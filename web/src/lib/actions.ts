"use server";

import { after } from "next/server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { and, eq, inArray, isNull, ne, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import { AI_PROVIDERS, type AiProvider } from "@/db/schema";
import { aiFailureMessage, configFor, testConfig } from "./ai";
import { PROVIDERS } from "./ai-providers";
import { getAiConfig, getAiSettings, removeAiSettings, saveAiSettings } from "./ai-settings";
import { findSimilarBookmarks, libraryQuery, listBookmarks, saveBookmark } from "./bookmarks";
import { findOrCreateCategory, pruneEmptyAiCategories, slugify, tidyName } from "./categories";
import { importBookmarks, type ImportResult } from "./import";
import { AI_UNAVAILABLE, userMessage } from "./errors";
import { checkBookmarkLink } from "./link-check";
import { listModels, type ModelList } from "./model-catalog";
import {
  drainPending,
  processBookmarks,
  recategorizeAll,
  recategorizeBookmarks,
  reembedLibrary,
  refreshSavedCopy,
  refreshSearchVector,
} from "./pipeline";
import { loadLibraryParams } from "./search-params";
import { generateToken, hashToken, requireUser } from "./session";
import { cleanTags } from "./tags";

export type ActionState = { ok?: boolean; error?: string; message?: string } | null;

/**
 * How long one background run keeps processing. Stays under the 300s function limit on Vercel;
 * anything left over is resumed by the next run.
 */
const PROCESSING_BUDGET_MS = 240_000;

function refresh() {
  revalidatePath("/", "layout");
}

// ---------- Bookmarks ----------

/** The next page of the library list. `filters` is the list's query string, e.g. "?category=recipes". */
export async function loadMoreBookmarksAction(filters: string, cursor: string) {
  const user = await requireUser();
  const params = loadLibraryParams(new URLSearchParams(filters));
  return listBookmarks(user.id, { ...libraryQuery(params), cursor });
}

export async function addBookmarkAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const user = await requireUser();
  let url = String(formData.get("url") ?? "").trim();
  if (!url) return { error: "Paste a link to save." };
  if (!/^https?:\/\//i.test(url)) url = `https://${url}`;
  try {
    const saved = await saveBookmark(user.id, { url });
    after(() => processBookmarks([saved.id]));
    refresh();
    if (saved.existed) return { ok: true, message: "Already in your library. Moved it to the top and refreshing it." };
    const [similar] = await findSimilarBookmarks(user.id, saved.url, 1).catch(() => []);
    if (similar) {
      return {
        ok: true,
        message: `Saved. Looks like you already have this page: “${similar.title || similar.url}”.`,
      };
    }
  } catch (err) {
    console.error("[add] save failed", err);
    return { error: userMessage(err, "That link couldn't be saved. Try again.") };
  }
  return { ok: true, message: "Saved. Summarizing and filing it now." };
}

/** Saves a link shared from another app (the /share page). Returns nothing; the page shows the result. */
export async function shareBookmarkAction(url: string, note: string | null) {
  const user = await requireUser();
  const saved = await saveBookmark(user.id, { url, note: note?.slice(0, 2000) || null });
  after(() => processBookmarks([saved.id]));
  refresh();
}

async function ownBookmark(userId: string, id: string) {
  const [row] = await db
    .select({ id: schema.bookmark.id, categoryId: schema.bookmark.categoryId })
    .from(schema.bookmark)
    .where(and(eq(schema.bookmark.id, id), eq(schema.bookmark.userId, userId)))
    .limit(1);
  if (!row) throw new Error("Bookmark not found.");
  return row;
}

export async function deleteBookmarkAction(id: string) {
  const user = await requireUser();
  await ownBookmark(user.id, id);
  await db.delete(schema.bookmark).where(eq(schema.bookmark.id, id));
  await pruneEmptyAiCategories(user.id);
  refresh();
  redirect("/library");
}

/** Re-fetches the page for the reader view (see `refreshSavedCopy`). */
export async function refreshSavedCopyAction(id: string): Promise<ActionState> {
  const user = await requireUser();
  let outcome: "updated" | "kept";
  try {
    outcome = await refreshSavedCopy(user.id, id);
  } catch (err) {
    console.error("[reader] refresh failed", err);
    return { error: `Couldn't fetch the page. ${userMessage(err, "It may be down or blocking automated readers.")}` };
  }
  if (outcome === "kept") {
    return { error: "The page now shows less than the saved copy (maybe a sign-in wall), so the saved copy was kept." };
  }
  refresh();
  return { ok: true };
}

/** Checks right away whether a bookmark's page still exists. */
export async function checkLinkAction(id: string): Promise<ActionState> {
  const user = await requireUser();
  const [row] = await db
    .select({ url: schema.bookmark.url })
    .from(schema.bookmark)
    .where(and(eq(schema.bookmark.id, id), eq(schema.bookmark.userId, user.id)))
    .limit(1);
  if (!row) return { error: "Bookmark not found." };
  const health = await checkBookmarkLink(id, row.url);
  refresh();
  if (health === "unknown") {
    return { error: "The site didn't give a clear answer (it may block automated checks). Try opening it yourself." };
  }
  return { ok: true, message: health === "ok" ? "The page is back up." : "Still gone." };
}

export async function reprocessBookmarkAction(id: string) {
  const user = await requireUser();
  await ownBookmark(user.id, id);
  await db.update(schema.bookmark).set({ status: "pending", error: null }).where(eq(schema.bookmark.id, id));
  after(() => processBookmarks([id]));
  refresh();
}

/** Saves the user's note on a bookmark; an empty note removes it. */
export async function setBookmarkNoteAction(id: string, note: string) {
  const user = await requireUser();
  const updated = await db
    .update(schema.bookmark)
    .set({ note: note.trim().slice(0, 5000) || null })
    .where(and(eq(schema.bookmark.id, id), eq(schema.bookmark.userId, user.id)))
    .returning({ id: schema.bookmark.id });
  if (!updated.length) throw new Error("Bookmark not found.");
  await refreshSearchVector(id);
  refresh();
}

/**
 * Replaces a bookmark's tags with the user's own. `tags` null hands them back to the AI, which
 * tags it again.
 */
export async function setBookmarkTagsAction(id: string, tags: string[] | null) {
  const user = await requireUser();
  const set =
    tags === null
      ? { tagsLocked: false, status: "pending" as const, error: null }
      : { tags: cleanTags(tags), tagsLocked: true };
  const updated = await db
    .update(schema.bookmark)
    .set(set)
    .where(and(eq(schema.bookmark.id, id), eq(schema.bookmark.userId, user.id)))
    .returning({ id: schema.bookmark.id });
  if (!updated.length) throw new Error("Bookmark not found.");
  if (tags === null) after(() => processBookmarks([id]));
  else await refreshSearchVector(id);
  refresh();
}

/** Stars (or un-stars) a bookmark. */
export async function setBookmarkFavoriteAction(id: string, favorite: boolean) {
  const user = await requireUser();
  const updated = await db
    .update(schema.bookmark)
    .set({ favoritedAt: favorite ? new Date() : null })
    .where(and(eq(schema.bookmark.id, id), eq(schema.bookmark.userId, user.id)))
    .returning({ id: schema.bookmark.id });
  if (!updated.length) throw new Error("Bookmark not found.");
  refresh();
}

/** Puts a bookmark on (or takes it off) the reading list. */
export async function setBookmarkReadAction(id: string, read: boolean) {
  const user = await requireUser();
  // Ownership is checked in the same statement: this runs on every open, so keep it to one query.
  const updated = await db
    .update(schema.bookmark)
    .set({ readAt: read ? new Date() : null })
    .where(and(eq(schema.bookmark.id, id), eq(schema.bookmark.userId, user.id)))
    .returning({ id: schema.bookmark.id });
  if (!updated.length) throw new Error("Bookmark not found.");
  refresh();
}

/** Clears the reading list in one go. */
export async function markAllReadAction() {
  const user = await requireUser();
  await db
    .update(schema.bookmark)
    .set({ readAt: new Date() })
    .where(and(eq(schema.bookmark.userId, user.id), isNull(schema.bookmark.readAt)));
  refresh();
}

/**
 * Moves a bookmark to a category. `choice` is a category id, "auto" to let the AI decide
 * again, or "new:<name>" to create a category on the spot.
 */
export async function setBookmarkCategoryAction(id: string, choice: string) {
  const user = await requireUser();
  await ownBookmark(user.id, id);

  if (choice === "auto") {
    await db.update(schema.bookmark).set({ categoryLocked: false }).where(eq(schema.bookmark.id, id));
    after(() => recategorizeBookmarks(user.id, [id]).then(() => pruneEmptyAiCategories(user.id)));
    refresh();
    return;
  }

  let categoryId: string;
  if (choice.startsWith("new:")) {
    const name = tidyName(choice.slice(4));
    if (!name) throw new Error("Give the category a name.");
    categoryId = (await findOrCreateCategory(user.id, { name }, "user")).id;
  } else {
    const [cat] = await db
      .select({ id: schema.category.id })
      .from(schema.category)
      .where(and(eq(schema.category.id, choice), eq(schema.category.userId, user.id)))
      .limit(1);
    if (!cat) throw new Error("Category not found.");
    categoryId = cat.id;
  }

  await db
    .update(schema.bookmark)
    .set({ categoryId, categoryLocked: true })
    .where(eq(schema.bookmark.id, id));
  await pruneEmptyAiCategories(user.id);
  refresh();
}

export type BulkOperation =
  | { kind: "read" }
  | { kind: "unread" }
  | { kind: "favorite" }
  | { kind: "unfavorite" }
  | { kind: "delete" }
  | { kind: "move"; categoryId: string };

const MAX_BULK = 500;

/** Applies one change to many of the user's bookmarks at once (the library's selection bar). */
export async function bulkBookmarksAction(ids: string[], op: BulkOperation): Promise<{ count: number }> {
  const user = await requireUser();
  const valid = [...new Set(ids)].filter((id) => /^[0-9a-f-]{36}$/i.test(id)).slice(0, MAX_BULK);
  if (!valid.length) return { count: 0 };
  const mine = and(eq(schema.bookmark.userId, user.id), inArray(schema.bookmark.id, valid));
  const returning = { id: schema.bookmark.id };

  let rows: { id: string }[];
  switch (op.kind) {
    case "read":
    case "unread":
      rows = await db
        .update(schema.bookmark)
        .set({ readAt: op.kind === "read" ? new Date() : null })
        .where(mine)
        .returning(returning);
      break;
    case "favorite":
      // Already-starred ones keep their original date.
      rows = await db
        .update(schema.bookmark)
        .set({ favoritedAt: sql`coalesce(${schema.bookmark.favoritedAt}, now())` })
        .where(mine)
        .returning(returning);
      break;
    case "unfavorite":
      rows = await db.update(schema.bookmark).set({ favoritedAt: null }).where(mine).returning(returning);
      break;
    case "delete":
      rows = await db.delete(schema.bookmark).where(mine).returning(returning);
      await pruneEmptyAiCategories(user.id);
      break;
    case "move": {
      const [cat] = await db
        .select({ id: schema.category.id })
        .from(schema.category)
        .where(and(eq(schema.category.id, op.categoryId), eq(schema.category.userId, user.id)))
        .limit(1);
      if (!cat) throw new Error("Category not found.");
      rows = await db
        .update(schema.bookmark)
        .set({ categoryId: cat.id, categoryLocked: true })
        .where(mine)
        .returning(returning);
      await pruneEmptyAiCategories(user.id);
      break;
    }
    default:
      throw new Error("Unknown action.");
  }
  refresh();
  return { count: rows.length };
}

// ---------- Categories ----------

export async function createCategoryAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const user = await requireUser();
  const name = tidyName(String(formData.get("name") ?? ""));
  const description = String(formData.get("description") ?? "").trim() || null;
  if (!name) return { error: "Give the category a name." };

  const [existing] = await db
    .select({ id: schema.category.id })
    .from(schema.category)
    .where(and(eq(schema.category.userId, user.id), eq(schema.category.slug, slugify(name))))
    .limit(1);
  if (existing) return { error: `You already have a category called ${name}.` };

  await findOrCreateCategory(user.id, { name, description }, "user");
  refresh();
  return { ok: true, message: `Created ${name}. Re-file your library to move matching bookmarks into it.` };
}

export async function updateCategoryAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const user = await requireUser();
  const id = String(formData.get("id") ?? "");
  const name = tidyName(String(formData.get("name") ?? ""));
  const description = String(formData.get("description") ?? "").trim() || null;
  if (!name) return { error: "Give the category a name." };

  const slug = slugify(name);
  const [clash] = await db
    .select({ id: schema.category.id })
    .from(schema.category)
    .where(
      and(eq(schema.category.userId, user.id), eq(schema.category.slug, slug), ne(schema.category.id, id)),
    )
    .limit(1);
  if (clash) return { error: `Another category is already called ${name}. Merge them instead.` };

  // Editing a category makes it the user's: it's no longer auto-deleted when empty.
  await db
    .update(schema.category)
    .set({ name, slug, description, source: "user" })
    .where(and(eq(schema.category.id, id), eq(schema.category.userId, user.id)));
  refresh();
  return { ok: true, message: "Saved changes." };
}

export async function deleteCategoryAction(id: string, refile: boolean) {
  const user = await requireUser();
  const moved = await db
    .update(schema.bookmark)
    .set({ categoryId: null, categoryLocked: false })
    .where(and(eq(schema.bookmark.categoryId, id), eq(schema.bookmark.userId, user.id)))
    .returning({ id: schema.bookmark.id });
  await db
    .delete(schema.category)
    .where(and(eq(schema.category.id, id), eq(schema.category.userId, user.id)));
  if (refile && moved.length) {
    after(() => recategorizeBookmarks(user.id, moved.map((m) => m.id)));
  }
  refresh();
}

/** Deletes every bookmark that has no category: the ones listed under "Uncategorized". */
export async function deleteUncategorizedAction(): Promise<{ deleted: number }> {
  const user = await requireUser();
  const deleted = await db
    .delete(schema.bookmark)
    .where(and(eq(schema.bookmark.userId, user.id), isNull(schema.bookmark.categoryId)))
    .returning({ id: schema.bookmark.id });
  refresh();
  return { deleted: deleted.length };
}

export async function mergeCategoryAction(fromId: string, intoId: string) {
  const user = await requireUser();
  if (fromId === intoId) return;
  const owned = await db
    .select({ id: schema.category.id })
    .from(schema.category)
    .where(eq(schema.category.userId, user.id));
  const ids = new Set(owned.map((c) => c.id));
  if (!ids.has(fromId) || !ids.has(intoId)) throw new Error("Category not found.");

  await db
    .update(schema.bookmark)
    .set({ categoryId: intoId })
    .where(and(eq(schema.bookmark.categoryId, fromId), eq(schema.bookmark.userId, user.id)));
  await db.delete(schema.category).where(eq(schema.category.id, fromId));
  refresh();
}

export async function recategorizeAllAction(): Promise<ActionState> {
  const user = await requireUser();
  after(() => recategorizeAll(user.id));
  return {
    ok: true,
    message: "Re-filing your library in the background. Bookmarks you placed by hand stay put.",
  };
}

export async function retryFailedAction() {
  const user = await requireUser();
  const failed = await db
    .update(schema.bookmark)
    .set({ status: "pending", error: null })
    .where(and(eq(schema.bookmark.userId, user.id), eq(schema.bookmark.status, "failed")))
    .returning({ id: schema.bookmark.id });
  after(() => processBookmarks(failed.map((f) => f.id)));
  refresh();
}

// ---------- Import ----------

/** One chunk of an import, parsed in the browser. `budget` is how many new links this import may still add. */
export async function importBookmarksAction(items: unknown, budget: number): Promise<ImportResult> {
  const user = await requireUser();
  return importBookmarks(user.id, items, budget);
}

/**
 * Works through the user's waiting bookmarks in the background: called once an import is in, and
 * by the app whenever it notices bookmarks sitting unprocessed with no job running.
 */
export async function processWaitingAction() {
  const user = await requireUser();
  after(() => drainPending(user.id, PROCESSING_BUDGET_MS));
  refresh();
}

// ---------- Extension tokens ----------

export async function createExtensionTokenAction(name: string) {
  const user = await requireUser();
  const token = generateToken();
  await db.insert(schema.apiToken).values({
    userId: user.id,
    name: name.trim().slice(0, 80) || "Browser extension",
    tokenHash: hashToken(token),
  });
  revalidatePath("/extension");
  return token;
}

export async function revokeExtensionTokenAction(id: string) {
  const user = await requireUser();
  await db
    .delete(schema.apiToken)
    .where(and(eq(schema.apiToken.id, id), eq(schema.apiToken.userId, user.id)));
  revalidatePath("/extension");
}

// ---------- AI key ----------

/**
 * Chat models for the settings picker. Uses the key being typed, else the saved key when it's for
 * the same provider, else OpenRouter's public list.
 */
export async function listModelsAction(provider: AiProvider, typedKey?: string): Promise<ModelList> {
  const user = await requireUser();
  if (!AI_PROVIDERS.includes(provider)) return { models: [], suggested: null };
  let apiKey = typedKey?.trim() || null;
  if (!apiKey) {
    const saved = await getAiSettings(user.id);
    const current = saved?.provider === provider ? await getAiConfig(user.id) : null;
    if (current?.source === "user") apiKey = current.apiKey;
  }
  return listModels(provider, apiKey);
}

/**
 * Saves the user's AI provider, key and model after one test call proves they work. Leaving the
 * key blank keeps the saved one (to change only the model). Bookmarks that failed or waited for a
 * key are then processed, and a provider switch re-embeds the library for search.
 */
export async function saveAiSettingsAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const user = await requireUser();
  const provider = String(formData.get("provider") ?? "") as AiProvider;
  if (!AI_PROVIDERS.includes(provider)) return { error: "Choose an AI provider." };
  let apiKey = String(formData.get("apiKey") ?? "").trim();
  const model = String(formData.get("model") ?? "").trim().slice(0, 200) || null;
  if (/\s/.test(apiKey)) return { error: "That doesn't look like an API key: it contains spaces." };

  if (!apiKey) {
    const saved = await getAiSettings(user.id);
    const current = saved?.provider === provider ? await getAiConfig(user.id) : null;
    if (!current || current.source !== "user") return { error: "Paste your API key." };
    apiKey = current.apiKey;
  }

  const ai = configFor(provider, apiKey, model);
  try {
    await testConfig(ai);
  } catch (err) {
    console.error("[ai-settings] key check failed", err);
    const reason = aiFailureMessage(err, ai, { inSettings: true });
    return {
      error:
        reason === AI_UNAVAILABLE
          ? `Couldn't get an answer from ${PROVIDERS[provider].name} with this key and model. Check both and try again.`
          : reason,
    };
  }

  try {
    await saveAiSettings(user.id, provider, apiKey, model);
  } catch (err) {
    console.error("[ai-settings] save failed", err);
    return { error: userMessage(err, "Couldn't save the key. Try again.") };
  }

  await db
    .update(schema.bookmark)
    .set({ status: "pending", error: null })
    .where(and(eq(schema.bookmark.userId, user.id), eq(schema.bookmark.status, "failed")));
  after(async () => {
    const started = Date.now();
    await drainPending(user.id, PROCESSING_BUDGET_MS);
    await reembedLibrary(user.id, PROCESSING_BUDGET_MS - (Date.now() - started));
  });
  refresh();
  return { ok: true, message: "Key saved and working. Any bookmarks waiting for it are being summarized now." };
}

export async function removeAiSettingsAction(): Promise<ActionState> {
  const user = await requireUser();
  await removeAiSettings(user.id);
  refresh();
  return { ok: true, message: "Key removed. New bookmarks are saved but not summarized until you add one." };
}

// ---------- Account data ----------

/** The word typed to confirm deleting everything. */
const DELETE_ALL_CONFIRMATION = "delete";

/** Deletes every bookmark, category, extension token and saved AI key the user has. The sign-in account itself stays. */
export async function deleteAllDataAction(confirmation: string): Promise<ActionState> {
  const user = await requireUser();
  if (confirmation.trim().toLowerCase() !== DELETE_ALL_CONFIRMATION) {
    return { error: `Type “${DELETE_ALL_CONFIRMATION}” to confirm.` };
  }
  try {
    await db.transaction(async (tx) => {
      await tx.delete(schema.bookmark).where(eq(schema.bookmark.userId, user.id));
      await tx.delete(schema.category).where(eq(schema.category.userId, user.id));
      await tx.delete(schema.apiToken).where(eq(schema.apiToken.userId, user.id));
      await tx.delete(schema.aiSettings).where(eq(schema.aiSettings.userId, user.id));
    });
  } catch (err) {
    console.error("[delete-all] failed", err);
    return { error: "Couldn't delete your data. Nothing was removed; try again." };
  }
  refresh();
  return { ok: true, message: "Everything is deleted. Your library is empty." };
}

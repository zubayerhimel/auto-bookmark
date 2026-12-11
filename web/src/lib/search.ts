import "server-only";
import { eq, inArray, sql, type SQL } from "drizzle-orm";
import { db, schema } from "@/db";
import type { BookmarkType } from "@/db/schema";
import { embeddingSpace, embedText, planSearch, type QueryPlan } from "./ai";
import { getAiConfig } from "./ai-settings";
import { escapeLike, mergeResults, parseSearchQuery, type SearchWhen } from "./search-query";
import type { SiteQuery } from "./site-query";
import { listFields, type BookmarkListItem } from "./bookmarks";

export type SearchResult = {
  results: (BookmarkListItem & { score: number })[];
  mode: "list" | "search";
  closeSpellings?: boolean;
  /** Filters read out of the request, shown back to the user. */
  understood: {
    searchText: string;
    site: string | null;
    favorites: boolean;
    when?: string | null;
    type: BookmarkType | null;
    category: string | null;
    savedAfter: string | null;
    savedBefore: string | null;
  } | null;
  terms: string[];
};

const RRF_K = 60;
// Cosine-distance cutoffs, tuned on OpenAI text-embedding-3-small: real matches land around
// 0.5-0.75 and unrelated bookmarks around 0.8-0.9. Other embedding models may need different values.
/** Semantic matches must be this close to the best match... */
const SEMANTIC_WINDOW = 0.08;
/** ...and no further than this, so a query with nothing related returns nothing semantic. */
const SEMANTIC_MAX_DISTANCE = 0.8;
/** Keyword hits that contain only some of the words must also be at least loosely related. */
const PARTIAL_KEYWORD_MAX_DISTANCE = 0.82;

function validDate(value: string | null | undefined) {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const d = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === value ? value : null;
}

function searchTimeZone(value?: string | null) {
  try {
    return new Intl.DateTimeFormat("en", { timeZone: value || "UTC" }).resolvedOptions().timeZone;
  } catch {
    return "UTC";
  }
}

async function loadResults(rows: { id: string; score: number }[]) {
  const ids = rows.map((r) => r.id);
  const items = ids.length
    ? await db
        .select(listFields)
        .from(schema.bookmark)
        .leftJoin(schema.category, eq(schema.category.id, schema.bookmark.categoryId))
        .where(inArray(schema.bookmark.id, ids))
    : [];
  const byId = new Map(items.map((i) => [i.id, i]));
  return rows
    .map((r) => {
      const item = byId.get(r.id);
      return item ? { ...item, score: Number(r.score) } : null;
    })
    .filter((r): r is NonNullable<typeof r> => r !== null);
}

type SearchOptions = {
  categoryId?: string | null;
  type?: BookmarkType | null;
  tz?: string | null;
  when?: SearchWhen | null;
  favorites?: boolean | null;
};

const urlHost = sql`lower(substring(b.url from '^[a-zA-Z][a-zA-Z0-9+.-]*://(?:www\\.)?([^/:?#]+)'))`;

function siteFilter(site: SiteQuery): SQL {
  if (site.type) return sql`b.type = ${site.type}`;
  if (site.site.includes(".") && !site.candidate) {
    return sql`(${urlHost} = ${site.site} or right(${urlHost}, length(${site.site}) + 1) = '.' || ${site.site})`;
  }
  return sql`(${site.site} = any(string_to_array(${urlHost}, '.')) or lower(b.site_name) = ${site.site})`;
}

async function prepareSearch(userId: string, q: string, opts: SearchOptions) {
  const tz = searchTimeZone(opts.tz);
  const today = new Intl.DateTimeFormat("en-CA", {
    timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit",
  }).format(new Date());
  const parsed = parseSearchQuery(q, today, opts.when);
  let site = parsed.site;
  if (site?.candidate) {
    const found = await db.execute(sql`
      select 1 from ${schema.bookmark} b
      where b.user_id = ${userId} and ${siteFilter(site)}
      limit 1
    `);
    if (!found.length) site = null;
  }
  return { tz, today, parsed: parsed.date, site, text: site ? site.rest : parsed.fallbackText };
}

function searchFilters(
  userId: string, opts: SearchOptions, tz: string, site: SiteQuery | null,
  after: string | null, before: string | null,
) {
  const filters: SQL[] = [sql`b.user_id = ${userId}`];
  if (opts.type) filters.push(sql`b.type = ${opts.type}`);
  if (opts.categoryId) filters.push(sql`b.category_id = ${opts.categoryId}`);
  if (site) filters.push(siteFilter(site));
  if (opts.favorites) filters.push(sql`b.favorited_at is not null`);
  // created_at is a timestamp without time zone, storing UTC wall time.
  const savedDate = sql`(b.created_at at time zone 'UTC' at time zone ${tz})::date`;
  if (after) filters.push(sql`${savedDate} >= ${after}::date`);
  if (before) filters.push(sql`${savedDate} <= ${before}::date`);
  return sql.join(filters, sql` and `);
}

async function newestResults(where: SQL, understood: SearchResult["understood"]): Promise<SearchResult> {
  const rows = await db.execute<{ id: string; score: number }>(sql`
    select b.id, 1 as score
    from ${schema.bookmark} b
    where ${where}
    order by b.created_at desc
    limit 100
  `);
  return { results: await loadResults(rows), understood, terms: [], mode: "list" };
}

let warnedFuzzy = false;
async function fuzzyRows(searchText: string, where: SQL) {
  try {
    // 0.45 allows a small spelling slip without filling sparse searches with unrelated names.
    const similarity = sql`word_similarity(${searchText.toLowerCase()}, lower(coalesce(b.title, '') || ' ' || coalesce(b.site_name, '') || ' ' || coalesce(b.author, '') || ' ' || coalesce(array_to_string(b.tags, ' '), '')))`;
    return await db.execute<{ id: string; score: number }>(sql`
      select b.id, ${similarity} as score
      from ${schema.bookmark} b
      where ${where} and ${similarity} >= 0.45
      order by score desc
      limit 10
    `);
  } catch {
    if (!warnedFuzzy) {
      console.warn("[search] Close-spelling search unavailable; keeping normal results.");
      warnedFuzzy = true;
    }
    return [];
  }
}

function searchTerms(text: string) {
  return [...new Set(text.toLowerCase().match(/[\p{L}\p{N}][\p{L}\p{N}'+#.-]{2,}/gu) ?? [])];
}

export async function quickSearch(userId: string, query: string, opts: SearchOptions = {}): Promise<SearchResult> {
  const q = query.trim().slice(0, 500);
  if (!q && !opts.when && !opts.type && !opts.favorites && !opts.categoryId) {
    return { results: [], understood: null, terms: [], mode: "list" };
  }
  const { tz, parsed, site, text } = await prepareSearch(userId, q, opts);
  const understood = {
    searchText: text, site: site?.site ?? null, favorites: !!opts.favorites,
    type: opts.type ?? site?.type ?? null, category: null,
    savedAfter: parsed?.from ?? null, savedBefore: parsed?.to ?? null, when: parsed?.label ?? null,
  };
  const where = searchFilters(userId, opts, tz, site, understood.savedAfter, understood.savedBefore);
  if (!text) return newestResults(where, understood);

  const words = text.split(/\s+/).map(escapeLike);
  const titleWords = sql.join(words.map((word) => sql`coalesce(b.title, '') ilike ${`%${word}%`}`), sql` and `);
  const matches = sql.join(words.map((word) => sql`(
    b.title ilike ${`%${word}%`} or b.site_name ilike ${`%${word}%`}
    or ${urlHost} ilike ${`%${word}%`} or b.author ilike ${`%${word}%`}
    or array_to_string(b.tags, ' ') ilike ${`%${word}%`}
  )`), sql` and `);
  const rows = await db.execute<{ id: string; score: number }>(sql`
    select b.id, 1 as score
    from ${schema.bookmark} b
    where ${where} and ${matches}
    order by (coalesce(b.title, '') ilike ${`${escapeLike(text)}%`}) desc,
      (${titleWords}) desc, b.created_at desc
    limit 10
  `);
  const fuzzy = rows.length ? [] : await fuzzyRows(text, where);
  return {
    results: await loadResults(rows.length ? rows : fuzzy), understood,
    terms: searchTerms(text), mode: "search", closeSpellings: fuzzy.length > 0,
  };
}

/**
 * Hybrid search: semantic similarity (pgvector) and keyword relevance (Postgres full-text)
 * merged with reciprocal rank fusion. Longer natural-language requests are first read by
 * the AI to pull out filters like "YouTube" or "last month".
 */
export async function searchBookmarks(
  userId: string,
  query: string,
  opts: SearchOptions = {},
): Promise<SearchResult> {
  const q = query.trim().slice(0, 500);
  if (!q && !opts.when && !opts.type && !opts.favorites && !opts.categoryId) {
    return { results: [], understood: null, terms: [], mode: "list" };
  }

  const { tz, today, parsed, site, text } = await prepareSearch(userId, q, opts);
  const listOnly = !text;

  const [categories, ai] = listOnly ? [[], null] as const : await Promise.all([
    db
      .select({ id: schema.category.id, name: schema.category.name })
      .from(schema.category)
      .where(eq(schema.category.userId, userId)),
    // Without an AI key, search still works on keywords alone.
    getAiConfig(userId),
  ]);

  let plan: QueryPlan | null = null;
  if (ai && text.split(/\s+/).length >= 3) {
    plan = await planSearch(ai, text, categories.map((c) => c.name), today).catch((err) => {
      console.error("[search] planning failed", err);
      return null;
    });
  }

  const searchText = plan?.searchText?.trim() || text;
  const type = opts.type ?? site?.type ?? (plan && plan.type !== "any" ? plan.type : null);
  const planCategory = plan?.category
    ? categories.find((c) => c.name.toLowerCase() === plan.category!.toLowerCase())
    : undefined;
  const categoryId = opts.categoryId ?? planCategory?.id ?? null;
  const after = parsed?.from ?? validDate(plan?.savedAfter);
  const before = parsed?.to ?? validDate(plan?.savedBefore);
  const understood = plan || parsed || site || opts.type || opts.favorites || opts.categoryId
    ? {
        searchText,
        site: site?.site ?? null,
        favorites: !!opts.favorites,
        type,
        category: planCategory?.name ?? null,
        savedAfter: after,
        savedBefore: before,
        when: parsed?.label ?? null,
      }
    : null;

  const where = searchFilters(userId, { ...opts, type, categoryId }, tz, site, after, before);
  if (listOnly) return newestResults(where, understood);

  const space = ai ? embeddingSpace(ai) : null;
  const embedding =
    ai && space
      ? await embedText(ai, searchText, "query").catch((err) => {
          console.error("[search] embedding failed, falling back to keywords", err);
          return null;
        })
      : null;

  // Bookmarks with every word rank first and are always kept, so exact names and IDs still match.
  // Partial (any-word) matches are kept only when the embedding says they're related too.
  const allWords = sql`nullif(plainto_tsquery('english', ${searchText})::text, '')::tsquery`;
  const anyWord = sql`nullif(replace(plainto_tsquery('english', ${searchText})::text, ' & ', ' | '), '')::tsquery`;
  const vector = embedding ? JSON.stringify(embedding) : null;
  // Vectors from another embedding model (before a provider switch) aren't comparable.
  const comparable = sql`b.embedding_model = ${space}`;
  const partialFilter = vector
    ? sql`(${comparable} and (b.embedding <=> ${vector}::vector) <= ${PARTIAL_KEYWORD_MAX_DISTANCE})`
    : sql`true`;

  const semantic = vector
    ? sql`
      sem as (
        select b.id, b.embedding <=> ${vector}::vector as dist
        from ${schema.bookmark} b
        where ${where} and b.embedding is not null and ${comparable}
        order by dist
        limit 40
      ),
      sem_ranked as (
        select id, row_number() over (order by dist) as r
        from sem
        where dist <= least((select min(dist) from sem) + ${SEMANTIC_WINDOW}, ${SEMANTIC_MAX_DISTANCE})
      ),`
    : sql`sem_ranked as (select null::uuid as id, null::bigint as r where false),`;

  const rows = await db.execute<{ id: string; score: number }>(sql`
    with ${semantic}
    kw as (
      select b.id,
             row_number() over (
               order by (b.search_vector @@ ${allWords}) desc, ts_rank_cd(b.search_vector, ${anyWord}) desc
             ) as r
      from ${schema.bookmark} b
      where ${where} and b.search_vector @@ ${anyWord}
        and (b.search_vector @@ ${allWords} or ${partialFilter})
      order by r
      limit 40
    )
    select coalesce(s.id, k.id) as id,
           coalesce(1.0 / (${RRF_K} + s.r), 0) + coalesce(1.0 / (${RRF_K} + k.r), 0) as score
    from sem_ranked s
    full outer join kw k on k.id = s.id
    order by score desc
    limit 30
  `);

  const fuzzy = rows.length < 5 ? await fuzzyRows(searchText, where) : [];
  const combined = mergeResults(rows, fuzzy);
  return {
    results: await loadResults(combined),
    understood,
    terms: searchTerms(searchText),
    mode: "search",
    closeSpellings: combined.length > rows.length,
  };
}

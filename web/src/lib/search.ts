import "server-only";
import { eq, inArray, sql, type SQL } from "drizzle-orm";
import { db, schema } from "@/db";
import type { BookmarkType } from "@/db/schema";
import { embeddingSpace, embedText, planSearch, type QueryPlan } from "./ai";
import { getAiConfig } from "./ai-settings";
import { parseDateQuery } from "./date-query";
import { listFields, type BookmarkListItem } from "./bookmarks";

export type SearchResult = {
  results: (BookmarkListItem & { score: number })[];
  /** Filters read out of the request, shown back to the user. */
  understood: {
    searchText: string;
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

/**
 * Hybrid search: semantic similarity (pgvector) and keyword relevance (Postgres full-text)
 * merged with reciprocal rank fusion. Longer natural-language requests are first read by
 * the AI to pull out filters like "YouTube" or "last month".
 */
export async function searchBookmarks(
  userId: string,
  query: string,
  opts: { categoryId?: string | null; type?: BookmarkType | null; tz?: string | null } = {},
): Promise<SearchResult> {
  const q = query.trim().slice(0, 500);
  if (!q) return { results: [], understood: null, terms: [] };

  const tz = searchTimeZone(opts.tz);
  const today = new Intl.DateTimeFormat("en-CA", {
    timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit",
  }).format(new Date());
  const parsed = parseDateQuery(q, today);
  const text = parsed ? parsed.rest : q;
  const dateOnly = parsed !== null && !text;

  const [categories, ai] = dateOnly ? [[], null] as const : await Promise.all([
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
  const type = opts.type ?? (plan && plan.type !== "any" ? plan.type : null);
  const planCategory = plan?.category
    ? categories.find((c) => c.name.toLowerCase() === plan.category!.toLowerCase())
    : undefined;
  const categoryId = opts.categoryId ?? planCategory?.id ?? null;
  const after = parsed?.from ?? validDate(plan?.savedAfter);
  const before = parsed?.to ?? validDate(plan?.savedBefore);
  const understood = plan || parsed
    ? {
        searchText,
        type,
        category: planCategory?.name ?? null,
        savedAfter: after,
        savedBefore: before,
        when: parsed?.label ?? null,
      }
    : null;

  const filters: SQL[] = [sql`b.user_id = ${userId}`];
  if (type) filters.push(sql`b.type = ${type}`);
  if (categoryId) filters.push(sql`b.category_id = ${categoryId}`);
  // created_at is a timestamp without time zone, storing UTC wall time.
  const savedDate = sql`(b.created_at at time zone 'UTC' at time zone ${tz})::date`;
  if (after) filters.push(sql`${savedDate} >= ${after}::date`);
  if (before) filters.push(sql`${savedDate} <= ${before}::date`);
  const where = sql.join(filters, sql` and `);

  if (dateOnly) {
    const rows = await db.execute<{ id: string; score: number }>(sql`
      select b.id, 1 as score
      from ${schema.bookmark} b
      where ${where}
      order by b.created_at desc
      limit 100
    `);
    return { results: await loadResults(rows), understood, terms: [] };
  }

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

  const results = await loadResults(rows);

  const terms = [...new Set(searchText.toLowerCase().match(/[\p{L}\p{N}][\p{L}\p{N}'+#.-]{2,}/gu) ?? [])];

  return {
    results,
    understood,
    terms,
  };
}

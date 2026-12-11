import { parseDateQuery } from "./date-query";
import { parseSiteQuery } from "./site-query";

export const SEARCH_WHEN = ["today", "yesterday", "this-week", "this-month"] as const;
export type SearchWhen = (typeof SEARCH_WHEN)[number];

export function parseSearchQuery(query: string, today: string, when?: SearchWhen | null) {
  const typedDate = parseDateQuery(query, today, true);
  const date = typedDate ?? (when ? parseDateQuery(when.replace(/-/g, " "), today) : null);
  const text = typedDate ? typedDate.rest : query;
  return { date, text, site: parseSiteQuery(text), fallbackText: typedDate ? parseDateQuery(query, today)!.rest : query };
}

/** Keep the smart order, then retain any instant hits it did not find. */
export function mergeResults<T extends { id: string }>(smart: readonly T[], quick: readonly T[]): T[] {
  const seen = new Set(smart.map((item) => item.id));
  return [...smart, ...quick.filter((item) => {
    if (seen.has(item.id)) return false;
    seen.add(item.id);
    return true;
  })];
}

export function escapeLike(value: string) {
  return value.replace(/[\\%_]/g, "\\$&");
}

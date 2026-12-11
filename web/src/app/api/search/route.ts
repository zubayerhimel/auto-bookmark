import { NextResponse } from "next/server";
import { createLoader, parseAsBoolean, parseAsString, parseAsStringLiteral } from "nuqs/server";
import { quickSearch, searchBookmarks } from "@/lib/search";
import { SEARCH_WHEN } from "@/lib/search-query";
import { BOOKMARK_KINDS } from "@/lib/search-params";
import { getRequestUserId } from "@/lib/session";

const loadParams = createLoader({
  q: parseAsString.withDefault(""),
  type: parseAsStringLiteral(BOOKMARK_KINDS),
  category: parseAsString,
  tz: parseAsString,
  quick: parseAsBoolean.withDefault(false),
  when: parseAsStringLiteral(SEARCH_WHEN),
  favorites: parseAsBoolean,
});

export async function GET(req: Request) {
  const userId = await getRequestUserId(req);
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { q, type, category, tz, quick, when, favorites } = loadParams(req);
  const isQuick = quick || new URL(req.url).searchParams.get("quick") === "1";
  try {
    const result = await (isQuick ? quickSearch : searchBookmarks)(userId, q, { categoryId: category, type, tz, when, favorites });
    return NextResponse.json(result);
  } catch (err) {
    console.error("[search]", err);
    return NextResponse.json({ error: "Search is unavailable right now." }, { status: 500 });
  }
}

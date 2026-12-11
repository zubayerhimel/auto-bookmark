"use client";

import { CircleAlertIcon, CornerDownLeftIcon, SearchIcon, SearchXIcon, XIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import { useQueryState } from "nuqs";
import { useEffect, useMemo, useRef, useState } from "react";
import type { SearchResult } from "@/lib/search";
import { mergeResults, type SearchWhen } from "@/lib/search-query";
import type { BookmarkType } from "@/db/schema";
import { Button } from "@/components/ui/button";
import type { BookmarkListItem } from "@/lib/bookmarks";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupInput } from "@/components/ui/input-group";
import { Kbd } from "@/components/ui/kbd";
import { Skeleton } from "@/components/ui/skeleton";
import { Spinner } from "@/components/ui/spinner";
import { AskAnswer } from "./ask-answer";
import { libraryParams } from "@/lib/search-params";
import { isComposing, isEditableTarget, isSlash } from "@/lib/keyboard";
import { BookmarkRow, bookmarkListClass } from "./bookmark-row";

type Result = Omit<SearchResult, "results"> & {
  results: (Omit<BookmarkListItem, "createdAt" | "readAt" | "favoritedAt"> & {
    createdAt: string;
    readAt: string | null;
    favoritedAt: string | null;
    score: number;
  })[];
};
type Answer = { q: string; data: Result | null; error: string | null };

const WHEN_CHIPS = [
  ["today", "Today"], ["yesterday", "Yesterday"], ["this-week", "This week"], ["this-month", "This month"],
] as const;
const KIND_CHIPS = [["web", "Pages"], ["youtube", "Videos"], ["tweet", "Posts on X"]] as const;

const TYPE_PLURAL = { web: "pages", tweet: "posts on X", youtube: "YouTube videos" } as const;

function fmtDate(iso: string) {
  return new Date(`${iso}T00:00:00`).toLocaleDateString("en", { month: "short", day: "numeric", year: "numeric" });
}

function describe(u: NonNullable<Result["understood"]>) {
  const kind = u.type ? TYPE_PLURAL[u.type] : "bookmarks";
  const subject = u.favorites ? (u.type ? `Favorite ${kind}` : "Favorites") : kind[0].toUpperCase() + kind.slice(1);
  const parts = [u.searchText
    ? `Looking for ${u.favorites ? `favorite ${u.type ? kind : "bookmarks"}` : u.type ? kind : "anything"} about “${u.searchText}”`
    : subject];
  if (u.site) parts.push(`from ${u.site}`);
  if (u.category) parts.push(`in ${u.category}`);
  if (u.when) parts.push(`saved ${u.when}`);
  else if (u.savedAfter && u.savedBefore) parts.push(`saved between ${fmtDate(u.savedAfter)} and ${fmtDate(u.savedBefore)}`);
  else if (u.savedAfter) parts.push(`saved after ${fmtDate(u.savedAfter)}`);
  else if (u.savedBefore) parts.push(`saved before ${fmtDate(u.savedBefore)}`);
  return parts.join(" ");
}

export function SearchPanel({ children }: { children: React.ReactNode }) {
  // Kept in the address bar as ?q= so a search survives reloads and can be shared.
  const [query, setQuery] = useQueryState("q", libraryParams.q);
  const router = useRouter();
  const [when, setWhen] = useState<SearchWhen | null>(null);
  const [kind, setKind] = useState<BookmarkType | null>(null);
  const [favorites, setFavorites] = useState(false);
  const [answer, setAnswer] = useState<Answer | null>(null);
  const [quickAnswer, setQuickAnswer] = useState<Answer | null>(null);
  const [navigation, setNavigation] = useState<{ q: string; results: Result["results"]; index: number } | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const trimmed = query.trim();
  const hasChips = !!(when || kind || favorites);
  const searching = trimmed.length >= 2 || hasChips;
  const requestKey = JSON.stringify([trimmed, when, kind, favorites]);
  const current = answer?.q === requestKey ? answer : null;
  const quick = quickAnswer?.q === requestKey ? quickAnswer : null;
  const data = useMemo(() => {
    if (!current?.data) return quick?.data && (quick.data.results.length > 0 || current) ? quick.data : null;
    if (!quick?.data) return current.data;
    const results = mergeResults(current.data.results, quick.data.results);
    return {
      ...current.data,
      results,
      closeSpellings: current.data.closeSpellings || (quick.data.closeSpellings && results.length > current.data.results.length),
    };
  }, [current, quick]);
  const error = current?.error ?? null;
  const listOnly = data?.mode === "list";
  const loading = searching && !current;
  const [asked, setAsked] = useState<string | null>(null);
  const canAsk = !!trimmed && (trimmed.endsWith("?") || trimmed.split(/\s+/).length >= 3);
  const askedThis = asked === trimmed;
  const ask = () => {
    if (canAsk) setAsked(trimmed);
  };
  const clear = () => {
    setQuery("");
    setWhen(null);
    setKind(null);
    setFavorites(false);
    setAsked(null);
    setNavigation(null);
  };
  const activeIndex = navigation?.q === requestKey && navigation.results === data?.results ? navigation.index : -1;
  const active = activeIndex >= 0 ? data?.results[activeIndex] : null;

  useEffect(() => {
    if (active) document.getElementById(`search-result-${active.id}`)?.scrollIntoView({ block: "nearest" });
  }, [active]);

  useEffect(() => {
    if (!searching) return;
    const quickController = new AbortController();
    const smartController = new AbortController();
    const params = new URLSearchParams({ q: trimmed, tz: Intl.DateTimeFormat().resolvedOptions().timeZone });
    if (when) params.set("when", when);
    if (kind) params.set("type", kind);
    if (favorites) params.set("favorites", "true");
    const run = async (quick: boolean, controller: AbortController) => {
      const setResult = quick ? setQuickAnswer : setAnswer;
      try {
        const res = await fetch(`/api/search?${params}${quick ? "&quick=1" : ""}`, { signal: controller.signal });
        const json = await res.json();
        if (!res.ok) throw new Error(json.error ?? "Search didn't work. Please try again.");
        if (!controller.signal.aborted) setResult({ q: requestKey, data: json, error: null });
      } catch (err) {
        if (!controller.signal.aborted) {
          setResult({ q: requestKey, data: null, error: (err as Error).message });
        }
      }
    };
    const quickTimer = setTimeout(() => run(true, quickController), 120);
    const smartTimer = setTimeout(() => run(false, smartController), 450);
    return () => {
      quickController.abort();
      smartController.abort();
      clearTimeout(quickTimer);
      clearTimeout(smartTimer);
    };
  }, [trimmed, when, kind, favorites, searching, requestKey]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (isSlash(e) && !isEditableTarget(e.target)) {
        e.preventDefault();
        inputRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <div>
      <div role="search">
        <label htmlFor="library-search" className="sr-only">
          Search your bookmarks
        </label>
        <InputGroup className="h-12 rounded-2xl bg-card shadow-[0_1px_2px_rgb(27_36_48/0.05)] sm:h-14">
          <InputGroupAddon className="pl-3.5">
            {loading ? <Spinner className="text-ring" /> : <SearchIcon />}
          </InputGroupAddon>
          <InputGroupInput
            ref={inputRef}
            id="library-search"
            type="search"
            role="combobox"
            aria-autocomplete="list"
            aria-haspopup="grid"
            aria-expanded={searching && !!data?.results.length}
            aria-controls={searching && data?.results.length ? "library-search-results" : undefined}
            aria-activedescendant={active ? `search-result-${active.id}` : undefined}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (isComposing(e.nativeEvent)) return;
              if (e.key === "ArrowDown" || e.key === "ArrowUp") {
                if (!data?.results.length) return;
                e.preventDefault();
                const index = e.key === "ArrowDown"
                  ? Math.min(activeIndex + 1, data.results.length - 1) : Math.max(activeIndex - 1, -1);
                setNavigation({ q: requestKey, results: data.results, index });
              } else if (e.key === "Escape") {
                e.preventDefault();
                if (active) setNavigation(null);
                else clear();
              } else if (e.key === "Enter") {
                if (active) {
                  e.preventDefault();
                  if (e.metaKey || e.ctrlKey) window.open(active.url, "_blank", "noopener,noreferrer");
                  else router.push(`/library/${active.id}`);
                } else ask();
              }
            }}
            placeholder="Search or ask about anything you've saved"
            autoComplete="off"
            enterKeyHint="search"
            className="text-base font-medium sm:text-lg [&::-webkit-search-cancel-button]:hidden"
          />
          <InputGroupAddon align="inline-end" className="gap-1 pr-2.5">
            {canAsk && !askedThis ? (
              <InputGroupButton variant="secondary" size="sm" onClick={ask} className="text-action">
                Ask
                <CornerDownLeftIcon data-icon="inline-end" />
              </InputGroupButton>
            ) : null}
            {query || hasChips ? (
              <InputGroupButton
                size="icon-sm"
                aria-label="Clear search"
                onClick={() => {
                  clear();
                  inputRef.current?.focus();
                }}
              >
                <XIcon />
              </InputGroupButton>
            ) : (
              <Kbd className="hidden sm:inline-flex">/</Kbd>
            )}
          </InputGroupAddon>
        </InputGroup>
      </div>

      <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 px-1">
        <div role="group" aria-label="When you saved it" className="flex flex-wrap items-center gap-1">
          <span className="mr-1 text-xs text-muted-foreground">Saved:</span>
          {WHEN_CHIPS.map(([value, label]) => (
            <Button
              key={value}
              variant={when === value ? "secondary" : "ghost"}
              size="xs"
              aria-pressed={when === value}
              className="rounded-full"
              onClick={() => setWhen(when === value ? null : value)}
            >
              {label}
            </Button>
          ))}
        </div>
        {searching ? (
          <>
            <div role="group" aria-label="Kind of bookmark" className="flex flex-wrap items-center gap-1">
              {KIND_CHIPS.map(([value, label]) => (
                <Button
                  key={value}
                  variant={kind === value ? "secondary" : "ghost"}
                  size="xs"
                  aria-pressed={kind === value}
                  className="rounded-full"
                  onClick={() => setKind(kind === value ? null : value)}
                >
                  {label}
                </Button>
              ))}
            </div>
            <Button
              variant={favorites ? "secondary" : "ghost"}
              size="xs"
              aria-pressed={favorites}
              className="rounded-full"
              onClick={() => setFavorites(!favorites)}
            >
              Favorites
            </Button>
          </>
        ) : null}
      </div>

      {!searching ? (
        <>
          <p className="mt-2 px-1 text-sm text-muted-foreground">
            Try “sourdough videos” or “what I saved last week”. Ask a question and press Enter for an answer.
          </p>
          {children}
        </>
      ) : (
        <section aria-busy={loading} className="mt-4">
          {askedThis ? <AskAnswer key={trimmed} question={trimmed} /> : null}
          {askedThis ? (
            <h2 className="mt-8 px-1 text-sm font-semibold text-ink-soft">Matching bookmarks</h2>
          ) : null}
          <div aria-live="polite" className={askedThis ? "mt-1" : undefined}>
            {error ? (
              <Alert variant={data?.results.length ? "default" : "destructive"} className="mb-3">
                <CircleAlertIcon />
                <AlertTitle>Search didn&apos;t work</AlertTitle>
                <AlertDescription>{error}</AlertDescription>
              </Alert>
            ) : null}
            {data ? (
              <>
                <p className="px-1 text-sm text-muted-foreground">
                  {data.understood ? `${describe(data.understood)}. ` : ""}
                  {data.results.length === 0
                    ? ""
                    : listOnly
                      ? `${data.results.length} ${data.results.length === 1 ? "bookmark" : "bookmarks"}, newest first.`
                      : `${data.results.length} ${data.results.length === 1 ? "match" : "matches"}, closest first.`}
                  {loading && data.results.length > 0 ? " Finding more…" : ""}
                  {data.closeSpellings ? " Also showing close spellings." : ""}
                  {data.results.length > 0 ? (
                    <span className="ml-3 hidden items-center gap-1 text-xs sm:inline-flex [@media(pointer:coarse)]:hidden">
                      <Kbd>↑</Kbd><Kbd>↓</Kbd> to move, <Kbd>Enter</Kbd> to open
                    </span>
                  ) : null}
                  {canAsk && !askedThis && data.results.length > 0 ? (
                    <>
                      {" "}
                      <button
                        type="button"
                        onClick={ask}
                        className="rounded-sm font-medium text-action underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
                      >
                        Get an answer
                      </button>
                    </>
                  ) : null}
                </p>
                {data.results.length === 0 ? (
                  <Empty className="mt-6 border border-dashed bg-card">
                    <EmptyHeader>
                      <EmptyMedia variant="icon">
                        <SearchXIcon />
                      </EmptyMedia>
                      <EmptyTitle>
                        {listOnly
                          ? data.understood?.when && !data.understood.site && !data.understood.type && !data.understood.favorites
                            ? `Nothing saved ${data.understood.when}`
                            : "No bookmarks found"
                          : "Nothing matches that yet"}
                      </EmptyTitle>
                      <EmptyDescription>
                        {listOnly
                          ? data.understood?.when && !data.understood.site && !data.understood.type && !data.understood.favorites
                            ? "Try a wider window, like “last month”."
                            : "Try another website or change the filters."
                          : "Describe it differently: who made it, what it helped you do, or a phrase you remember from it."}
                      </EmptyDescription>
                    </EmptyHeader>
                  </Empty>
                ) : (
                  <ol id="library-search-results" role="grid" aria-label="Matching bookmarks" className={`mt-4 ${bookmarkListClass}`}>
                    {data.results.map((item, index) => (
                      <BookmarkRow key={item.id} id={`search-result-${item.id}`} active={index === activeIndex} item={item} terms={data.terms} />
                    ))}
                  </ol>
                )}
              </>
            ) : !error ? (
              <div className={`py-2 ${bookmarkListClass}`} aria-label="Searching">
                {[0, 1, 2].map((i) => (
                  <div key={i} className="relative rounded-2xl border border-rule bg-card py-4 pr-4 pl-10 sm:pl-12">
                    <span aria-hidden className="ribbon-mark absolute -top-px left-4 h-9 w-2.5 bg-paper sm:left-5" />
                    <div className="flex flex-col gap-2">
                      <Skeleton className="h-3 w-24" />
                      <Skeleton className="h-5 w-3/4" />
                      <Skeleton className="h-4 w-full" />
                    </div>
                  </div>
                ))}
              </div>
            ) : null}
          </div>
        </section>
      )}
    </div>
  );
}

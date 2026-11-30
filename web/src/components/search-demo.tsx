"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import { CornerDownLeft, FileText, MessageSquareText, MonitorPlay, RotateCcw, SearchIcon } from "lucide-react";
import { Highlight } from "@/components/highlight";

type Tag = "about" | "saved";
type Phase = "idle" | "typing" | "submitted" | "parsed" | "results";

// The query, split so the phrases the search understood can be highlighted in place.
const parts: { text: string; tag?: Tag }[] = [
  { text: "something about " },
  { text: "why databases use B-trees", tag: "about" },
  { text: ", I saved it " },
  { text: "in the spring", tag: "saved" },
];
const query = parts.map((p) => p.text).join("");
const starts = parts.map((_, i) => parts.slice(0, i).reduce((n, p) => n + p.text.length, 0));

const understood: { label: string; value: string; tag?: Tag }[] = [
  { label: "About", value: "why databases use B-trees", tag: "about" },
  { label: "Kind", value: "Anything" },
  { label: "Saved", value: "Between Mar 1 and May 31", tag: "saved" },
];

const demoResults = [
  {
    category: "Databases",
    color: "#2446C7",
    icon: MonitorPlay,
    title: "B-Trees and LSM Trees, explained with a library card catalog",
    summary:
      "Why most databases index with B-trees: page-sized nodes keep disk reads few. LSM trees trade some read speed for much faster writes, which is why write-heavy stores prefer them.",
    source: "YouTube",
    when: "Saved Apr 12",
    hits: ["B-trees", "databases"],
  },
  {
    category: "Databases",
    color: "#2446C7",
    icon: FileText,
    title: "Your index is a tree, and that's the point",
    summary:
      "A short essay on how B-tree fan-out keeps lookups to three or four page reads even for billions of rows.",
    source: "blog.jcole.us",
    when: "Saved May 3",
    hits: ["B-tree"],
  },
  {
    category: "Interview prep",
    color: "#C2410C",
    icon: MessageSquareText,
    title: "Thread: data structures every backend engineer should know",
    summary: "Eight structures with one-line reasons, starting with B-trees and ending with Bloom filters.",
    source: "Post on X",
    when: "Saved Mar 20",
    hits: ["B-trees"],
  },
];

// Delay before typing a character, given the one before it. Deterministic jitter reads as a person typing.
function keyDelay(prev: string, i: number) {
  if (prev === ",") return 260;
  if (prev === " ") return 55 + ((i * 37) % 45);
  return 20 + ((i * 53) % 30);
}

const delay = (ms: number) => ({ "--d": `${ms}ms` }) as CSSProperties;

export function SearchDemo() {
  const fieldRef = useRef<HTMLDivElement>(null);
  // The server renders the finished search, so it reads fine without JS and doesn't flash if already on screen.
  const [typed, setTyped] = useState(query.length);
  const [phase, setPhase] = useState<Phase>("results");
  const [play, setPlay] = useState(0);

  useEffect(() => {
    const el = fieldRef.current;
    if (!el) return;
    let reset = false;
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          io.disconnect();
          if (reset) setPlay((p) => p + 1);
        } else if (!reset) {
          reset = true;
          setTyped(0);
          setPhase("idle");
        }
      },
      { rootMargin: "0px 0px -30% 0px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    if (!play) return;
    const timers: number[] = [];
    const at = (ms: number, fn: () => void) => void timers.push(window.setTimeout(fn, ms));

    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      at(0, () => {
        setTyped(query.length);
        setPhase("results");
      });
    } else {
      let t = 150;
      at(t, () => setPhase("typing"));
      t += 350;
      for (let i = 1; i <= query.length; i++) {
        t += keyDelay(query[i - 2] ?? "", i);
        at(t, () => setTyped(i));
      }
      at((t += 300), () => setPhase("submitted"));
      at((t += 140), () => setPhase("parsed"));
      at((t += 650), () => setPhase("results"));
    }
    return () => timers.forEach(clearTimeout);
  }, [play]);

  function replay() {
    setTyped(0);
    setPhase("idle");
    setPlay((p) => p + 1);
  }

  const focused = phase === "typing" || phase === "submitted";
  const parsed = phase === "parsed" || phase === "results";
  const done = phase === "results";

  const shown = parts.map((p, i) => {
    const text = p.text.slice(0, Math.max(0, typed - starts[i]));
    if (!text) return null;
    return p.tag ? (
      <span key={i} className="query-mark" data-tag={p.tag} style={delay(p.tag === "saved" ? 220 : 0)}>
        {text}
      </span>
    ) : (
      text
    );
  });

  return (
    <section aria-labelledby="search-heading" className="border-y border-rule bg-card">
      <div className="mx-auto max-w-6xl px-5 py-16 sm:px-8 sm:py-24">
        <h2 id="search-heading" className="text-2xl font-bold tracking-tight sm:text-3xl">
          Search the way you remember
        </h2>
        <p className="mt-3 max-w-[56ch] text-ink-soft sm:text-lg">
          Describe what it was about, what kind of thing it was, or roughly when you saved it. Results match meaning,
          not just the words you typed.
        </p>

        <figure
          aria-label="Example search"
          className="search-demo mt-10 sm:mt-14"
          data-parsed={parsed || undefined}
          data-results={done || undefined}
        >
          <div
            ref={fieldRef}
            className="search-field flex items-start gap-3 rounded-2xl bg-paper py-4 pr-3 pl-4 sm:gap-5 sm:py-5 sm:pr-4 sm:pl-6"
            data-focused={focused || undefined}
          >
            <SearchIcon className="mt-1 size-5 shrink-0 text-ink-faint sm:mt-2 sm:size-6" aria-hidden />
            <p className="grid min-w-0 flex-1 text-[1.35rem] leading-snug font-medium tracking-[-0.01em] sm:text-[1.9rem] sm:leading-[1.25] sm:tracking-[-0.012em]">
              <span className="sr-only">{query}</span>
              {/* Reserves the finished query's height so nothing below shifts while it types. */}
              <span aria-hidden className="invisible [grid-area:1/1]">
                {query}
              </span>
              <span aria-hidden className="[grid-area:1/1]">
                {shown}
                {phase !== "idle" && !done && (
                  <span className="search-caret" data-blink={typed === 0 || typed === query.length || undefined} />
                )}
                {typed === 0 && <span className="text-ink-faint">Describe what you remember…</span>}
              </span>
            </p>
            <div className="grid shrink-0 place-items-center *:[grid-area:1/1] sm:mt-0.5">
              <kbd aria-hidden className="search-enter" data-pressed={phase === "submitted" || undefined} data-hidden={done || undefined}>
                <CornerDownLeft className="size-4" />
              </kbd>
              <button
                type="button"
                onClick={replay}
                inert={!done}
                aria-label="Replay the example search"
                className="search-replay"
                data-hidden={!done || undefined}
              >
                <RotateCcw className="size-4" />
              </button>
            </div>
          </div>

          <div className="mt-8 grid gap-8 sm:mt-10 lg:grid-cols-[16rem_minmax(0,1fr)] lg:gap-14">
            <div>
              <h3 className="demo-reveal text-sm font-semibold">Understood as</h3>
              <dl className="mt-3 grid grid-cols-[4rem_minmax(0,1fr)] gap-y-2 text-sm">
                {understood.map((u, i) => (
                  <div key={u.label} className="contents">
                    <dt className="demo-reveal text-ink-faint" style={delay(120 + i * 110)}>
                      {u.label}
                    </dt>
                    <dd className="demo-reveal" style={delay(120 + i * 110)}>
                      {u.tag ? (
                        <span className="query-mark" data-tag={u.tag} style={delay(300 + i * 110)}>
                          {u.value}
                        </span>
                      ) : (
                        u.value
                      )}
                    </dd>
                  </div>
                ))}
              </dl>
            </div>

            <ol aria-label="Results" className="flex flex-col divide-y divide-rule">
              {demoResults.map((r, i) => (
                <li
                  key={r.title}
                  className="demo-result grid grid-cols-[4px_minmax(0,1fr)] gap-3 py-4 first:pt-0 sm:gap-4"
                  style={delay(i * 80)}
                >
                  <span className="rounded-full" style={{ background: r.color }} aria-hidden />
                  <div className="min-w-0">
                    <p className="category-label text-xs font-semibold" style={{ "--label": r.color } as CSSProperties}>
                      {r.category}
                    </p>
                    <p className="mt-0.5 text-[1.05rem] leading-snug font-semibold">
                      <Highlight text={r.title} terms={r.hits} />
                    </p>
                    <p className="mt-1 max-w-[68ch] text-sm leading-[1.55] text-ink-soft">
                      <Highlight text={r.summary} terms={r.hits} />
                    </p>
                    <p className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-ink-soft">
                      <span className="inline-flex items-center gap-1.5">
                        <r.icon className="size-3.5" aria-hidden />
                        {r.source}
                      </span>
                      <span>{r.when}</span>
                    </p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </figure>
      </div>
    </section>
  );
}

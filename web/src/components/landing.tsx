import type { CSSProperties } from "react";
import { SignInButton, SignUpButton } from "@clerk/nextjs";
import { ThemeToggle } from "@/components/theme-toggle";
import { BookmarkIcon, CheckIcon } from "lucide-react";
import { LegalLinks } from "@/components/legal-page";
import { LogoMark } from "@/components/logo";
import { Reveal } from "@/components/reveal";
import { SearchDemo } from "@/components/search-demo";
import { Button } from "@/components/ui/button";
import { Shortcut } from "@/components/shortcut";

// Sorted longest first, so the shortest ribbons leave room for the caption.
const shelf = [
  { name: "Databases", count: 48, color: "#2446C7" },
  { name: "Interview prep", count: 37, color: "#C2410C" },
  { name: "Typography", count: 31, color: "#7C3AED" },
  { name: "Running", count: 22, color: "#15803D" },
  { name: "Climate", count: 18, color: "#0F766E" },
  { name: "Home office", count: 12, color: "#0369A1" },
  { name: "Sourdough", count: 3, color: "#B45309" },
];

function AuthButtons({ next, size = "lg" }: { next: string; size?: "lg" | "default" }) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <SignUpButton mode="redirect" forceRedirectUrl={next} signInForceRedirectUrl={next}>
        <Button size={size} className={size === "lg" ? "h-12 rounded-full px-7 text-base" : "rounded-full px-5"}>
          Create your library
        </Button>
      </SignUpButton>
      <SignInButton mode="redirect" forceRedirectUrl={next} signUpForceRedirectUrl={next}>
        <Button size={size} variant="ghost" className={size === "lg" ? "h-12 rounded-full px-5 text-base" : "rounded-full px-4"}>
          Sign in
        </Button>
      </SignInButton>
    </div>
  );
}

function Shelf() {
  return (
    <figure className="relative sm:flex sm:items-end sm:gap-8 lg:block lg:pr-1">
      <ul className="flex shrink-0 items-start justify-between gap-1.5 overflow-hidden border-t-2 border-ink sm:justify-start sm:gap-3 lg:gap-3.5 lg:border-t-0">
        {shelf.map((c, i) => {
          const fresh = i === shelf.length - 1;
          return (
            <li
              key={c.name}
              className="ribbon flex w-[13%] max-w-11 flex-col items-center justify-between pt-3 pb-5 text-white sm:w-11 lg:w-13 lg:max-w-none lg:pt-4 lg:pb-6"
              data-fresh={fresh || undefined}
              style={{ "--n": c.count, "--i": i, background: c.color } as CSSProperties}
            >
              <span className="text-[0.75rem] font-semibold whitespace-nowrap [writing-mode:vertical-rl] sm:text-[0.8125rem] lg:text-sm">
                {c.name}
              </span>
              <span className="text-[0.75rem] font-medium tabular-nums opacity-85">
                {c.count}
                <span className="sr-only"> bookmarks</span>
              </span>
            </li>
          );
        })}
      </ul>
      <figcaption className="ribbon-caption mt-4 max-w-[30ch] text-sm leading-snug text-ink-soft sm:mt-0 lg:absolute lg:text-right lg:top-[24.5rem] lg:right-0 lg:mt-0 lg:w-60">
        Your categories, sized by how much you&apos;ve saved. Sourdough is new: it appeared when you saved a third
        bread video.
      </figcaption>
    </figure>
  );
}

function SaveTimeline() {
  return (
    <section aria-labelledby="timeline-heading" className="mx-auto max-w-6xl px-5 py-16 sm:px-8 sm:py-24">
      <h2 id="timeline-heading" className="text-2xl font-bold tracking-tight sm:text-3xl">
        What happens when you click save
      </h2>

      <ol className="mt-10 grid gap-10 sm:mt-14 md:grid-cols-3 md:gap-8">
        <Reveal as="li" className="timeline-step flex flex-col" style={{ "--i": 0 } as CSSProperties}>
          <p className="step-rule pt-3 text-sm font-semibold tabular-nums">0 seconds</p>
          <div className="step-body">
            <div aria-hidden className="mt-5 flex h-11 items-center gap-2 rounded-full bg-card px-4 text-sm text-ink-faint shadow-[0_0_0_1px_var(--rule)]">
              <span className="min-w-0 flex-1 truncate">youtube.com/watch?v=Fo9…</span>
              <span className="relative grid size-7 place-items-center rounded-md bg-paper text-ink">
                <BookmarkIcon className="size-4" />
                <span className="step-pop absolute -top-1 -right-1 grid size-3.5 place-items-center rounded-full bg-[#15803D] text-white">
                  <CheckIcon className="size-2.5" strokeWidth={3.5} />
                </span>
              </span>
            </div>
            <h3 className="mt-5 font-semibold">You save it</h3>
            <p className="mt-1 max-w-[42ch] text-sm text-ink-soft">
              Click the extension in your toolbar or press{" "}
              <Shortcut keys={["alt", "shift", "S"]} keyClassName="bg-card text-ink shadow-[0_0_0_1px_var(--rule)]" />
              <span>. Right-click a link to save it without opening it.</span>
            </p>
          </div>
        </Reveal>

        <Reveal as="li" className="timeline-step flex flex-col" style={{ "--i": 1 } as CSSProperties}>
          <p className="step-rule pt-3 text-sm font-semibold tabular-nums">A few seconds later</p>
          <div className="step-body">
            <div aria-hidden className="mt-5 grid h-11 grid-cols-[4px_minmax(0,1fr)] gap-3">
              <span className="ribbon-pending rounded-full" />
              <div className="min-w-0 self-center">
                <p className="text-xs font-semibold text-ink-faint">Reading and summarizing…</p>
                <p className="truncate text-sm font-semibold">B-Trees and LSM Trees, explained</p>
              </div>
            </div>
            <h3 className="mt-5 font-semibold">AI reads it</h3>
            <p className="mt-1 max-w-[42ch] text-sm text-ink-soft">
              It reads the article, the post, or the video&apos;s transcript, then writes a short summary, key points and
              tags.
            </p>
          </div>
        </Reveal>

        <Reveal as="li" className="timeline-step flex flex-col" style={{ "--i": 2 } as CSSProperties}>
          <p className="step-rule pt-3 text-sm font-semibold tabular-nums">Done</p>
          <div className="step-body">
            <div aria-hidden className="mt-5 grid h-11 grid-cols-[4px_minmax(0,1fr)] gap-3">
              <span className="step-fill rounded-full bg-action" />
              <div className="min-w-0 self-center">
                <p className="text-xs font-semibold text-action">Databases</p>
                <p className="truncate text-sm font-semibold">B-Trees and LSM Trees, explained</p>
              </div>
            </div>
            <h3 className="mt-5 font-semibold">It&apos;s filed</h3>
            <p className="mt-1 max-w-[42ch] text-sm text-ink-soft">
              It goes under the category that fits, or a new one when nothing does. Rename, merge or move things
              whenever you like.
            </p>
          </div>
        </Reveal>
      </ol>
    </section>
  );
}

export function Landing({ next }: { next: string }) {
  return (
    <div className="overflow-x-clip">
      <div className="mx-auto grid max-w-6xl grid-cols-1 px-5 sm:px-8 lg:min-h-[42rem] lg:grid-cols-[minmax(0,1fr)_auto] lg:gap-x-16">
        <header className="flex h-16 items-center lg:col-start-1 lg:row-start-1 lg:h-20">
          <span className="inline-flex items-center gap-2 text-lg font-bold tracking-tight">
            <LogoMark className="size-7" />
            Auto Bookmark
          </span>
        </header>

        <div className="lg:col-start-2 lg:row-span-2 lg:row-start-1">
          <Shelf />
        </div>

        <section className="pt-10 pb-16 sm:pt-14 lg:col-start-1 lg:row-start-2 lg:self-center lg:pt-0 lg:pb-24">
          <h1 className="text-[clamp(2.6rem,7.4vw,4.6rem)] leading-[0.98] font-bold tracking-[-0.035em] text-balance">
            Save anything once. Find it by <span className="hero-mark">describing it</span>.
          </h1>
          <p className="mt-6 max-w-[36rem] text-base leading-relaxed text-ink-soft sm:text-lg">
            One click saves the page, the post on X, or the YouTube video you&apos;re looking at. AI reads it, writes a
            short summary, and files it under a category that fits, adding new categories as your interests change.
          </p>
          <div className="mt-9">
            <AuthButtons next={next} />
          </div>
          <p className="mt-4 text-sm text-ink-faint">Works in Chrome, Edge, Brave and Arc.</p>
        </section>
      </div>

      <SearchDemo />
      <SaveTimeline />

      <footer className="border-t border-rule">
        <div className="mx-auto flex max-w-6xl flex-col gap-7 px-5 py-16 sm:flex-row sm:items-end sm:justify-between sm:px-8 sm:py-24">
          <p className="max-w-[18ch] text-[clamp(1.75rem,4.2vw,2.75rem)] leading-[1.05] font-bold tracking-[-0.03em] text-balance">
            Start with the next thing you want to keep.
          </p>
          <AuthButtons next={next} />
        </div>
        <div className="mx-auto flex max-w-6xl items-center justify-between border-t border-rule px-5 py-4 sm:px-8">
          <span className="inline-flex items-center gap-2 text-sm font-bold tracking-tight text-ink-soft">
            <LogoMark className="size-5" />
            Auto Bookmark
          </span>
          <div className="flex items-center gap-4">
            <LegalLinks />
            <ThemeToggle />
          </div>
        </div>
      </footer>
    </div>
  );
}

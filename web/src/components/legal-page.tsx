import Link from "next/link";
import { LogoMark } from "@/components/logo";
import { ThemeToggle } from "@/components/theme-toggle";
import { cn } from "@/lib/utils";

export const LEGAL_CONTACT_EMAIL = "zubayerhimel0@gmail.com";
export const LEGAL_UPDATED = "November 30, 2026";

/** "Privacy" and "Terms" links for page footers. `className` replaces the default spacing and type styles. */
export function LegalLinks({ className = "gap-4 text-sm text-ink-soft" }: { className?: string }) {
  return (
    <nav aria-label="Legal" className={cn("flex items-center", className)}>
      <Link href="/privacy" className="hover:text-ink hover:underline">
        Privacy
      </Link>
      <Link href="/terms" className="hover:text-ink hover:underline">
        Terms
      </Link>
    </nav>
  );
}

export function ContactEmail() {
  return <a href={`mailto:${LEGAL_CONTACT_EMAIL}`}>{LEGAL_CONTACT_EMAIL}</a>;
}

/** Shared layout for the privacy policy and terms of service. */
export function LegalPage({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="mx-auto flex min-h-dvh max-w-6xl flex-col px-5 sm:px-8">
      <header className="flex h-16 items-center lg:h-20">
        <Link href="/" className="inline-flex items-center gap-2 text-lg font-bold tracking-tight">
          <LogoMark className="size-7" />
          Auto Bookmark
        </Link>
      </header>

      <main className="mx-auto w-full max-w-[68ch] flex-1 py-10 sm:py-14">
        <h1 className="text-[clamp(2rem,5vw,3rem)] leading-tight font-bold tracking-[-0.025em]">{title}</h1>
        <p className="mt-3 text-sm text-ink-faint">Last updated {LEGAL_UPDATED}</p>
        <div
          className={cn(
            "mt-10 flex flex-col gap-4 leading-[1.7] text-pretty text-ink-soft",
            "[&_h2]:mt-8 [&_h2]:text-xl [&_h2]:leading-snug [&_h2]:font-semibold [&_h2]:tracking-tight [&_h2]:text-ink",
            "[&_h3]:mt-3 [&_h3]:font-semibold [&_h3]:text-ink",
            "[&_ul]:flex [&_ul]:list-disc [&_ul]:flex-col [&_ul]:gap-2 [&_ul]:pl-6 [&_ul]:marker:text-ink-faint",
            "[&_strong]:font-semibold [&_strong]:text-ink",
            "[&_a]:text-ink [&_a]:underline [&_a]:underline-offset-2",
          )}
        >
          {children}
        </div>
      </main>

      <footer className="flex items-center justify-between border-t border-rule py-4">
        <LegalLinks />
        <ThemeToggle />
      </footer>
    </div>
  );
}

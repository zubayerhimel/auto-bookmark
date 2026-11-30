import type { Metadata } from "next";
import Link from "next/link";
import { ContactEmail, LegalPage } from "@/components/legal-page";

export const metadata: Metadata = {
  title: "Terms of Service",
  description: "The terms for using Auto Bookmark and its browser extension.",
  alternates: { canonical: "/terms" },
};

export default function TermsPage() {
  return (
    <LegalPage title="Terms of Service">
      <p>
        These terms cover your use of Auto Bookmark: the web app at{" "}
        <a href="https://auto-bookmark.vercel.app">auto-bookmark.vercel.app</a> and the Auto Bookmark browser
        extension (together, the &ldquo;service&rdquo;). Auto Bookmark is run by an individual developer based in
        Bangladesh (&ldquo;we&rdquo;, &ldquo;us&rdquo;). By creating an account or using the service, you agree to
        these terms and to our <Link href="/privacy">Privacy Policy</Link>. If you don&apos;t agree, don&apos;t use
        the service.
      </p>

      <h2>Who can use it</h2>
      <p>
        You must be at least 16 years old, and old enough to agree to these terms where you live. If you use Auto
        Bookmark on behalf of an organization, you confirm you&apos;re allowed to accept these terms for it.
      </p>

      <h2>Your account</h2>
      <p>
        You sign in through Clerk with Google or your email address. Keep access to your account and your extension
        secure; you&apos;re responsible for what happens under your account. If you think someone else has access,
        disconnect your extensions on the <Link href="/extension">Browser extension</Link> page and tell us.
      </p>

      <h2>What the service does</h2>
      <p>
        Auto Bookmark saves web pages, posts and videos you choose, uses AI to summarize and categorize them, and
        lets you search your library and ask questions about it. It also checks saved links from time to time to
        flag ones that no longer work. Features may change, be added or be removed over time. The service is
        currently free.
      </p>

      <h2>AI features</h2>
      <ul>
        <li>
          <strong>Your own key.</strong> If you add an API key from an AI provider, the service uses it to process
          your bookmarks. You&apos;re responsible for any charges from that provider and for following its terms. We
          aren&apos;t responsible for the provider&apos;s availability, pricing or decisions, such as rejecting your
          key.
        </li>
        <li>
          <strong>Our shared key.</strong> If you haven&apos;t added a key, we may process your bookmarks with our
          own Google Gemini key. This is a courtesy we may limit, change or stop at any time.
        </li>
        <li>
          <strong>Accuracy.</strong> Summaries, key points, tags, categories, search results and answers are written
          by AI and can be incomplete or wrong. Don&apos;t rely on them for medical, legal, financial or other
          important decisions without checking the original.
        </li>
      </ul>

      <h2>Your content</h2>
      <p>
        You keep all rights to what you save, the notes you write and the categories you create (&ldquo;your
        content&rdquo;). You give us permission to store, copy, process and display your content, and to send it to
        the AI provider described in our Privacy Policy, only as needed to run the service for you. This permission
        ends when you delete your content, apart from copies that remain briefly in backups.
      </p>
      <p>
        The pages, posts and videos you save belong to their owners. Auto Bookmark keeps a private copy of their
        text for your personal use. You&apos;re responsible for making sure that what you save, and how you use it,
        respects the rights of others and the terms of the sites you save from.
      </p>

      <h2>Acceptable use</h2>
      <p>Don&apos;t use Auto Bookmark to:</p>
      <ul>
        <li>break the law, or infringe anyone&apos;s intellectual property, privacy or other rights;</li>
        <li>store or share content that exploits children, or that is otherwise illegal;</li>
        <li>
          scrape, crawl or bulk-download websites, or send automated or excessive requests, beyond normal personal
          bookmarking;
        </li>
        <li>
          probe, attack or disrupt the service or the systems it connects to, or try to get around its limits or
          security;
        </li>
        <li>access another person&apos;s account or data without permission;</li>
        <li>resell or redistribute the service without our written permission.</li>
      </ul>

      <h2>Limits</h2>
      <p>
        To keep the service fair and costs reasonable, we set limits, such as at most 500 new links per import. We
        may add or adjust limits when needed.
      </p>

      <h2>Ending your use</h2>
      <p>
        You can stop using Auto Bookmark at any time. <strong>Start over</strong> on the{" "}
        <Link href="/import">Import bookmarks</Link> page deletes your bookmarks, categories, extension access keys
        and AI key; email us at <ContactEmail /> to also delete your account.
      </p>
      <p>
        We may suspend or close your account if you break these terms, if your use puts the service or others at
        risk, or if the law requires it. Where reasonable, we&apos;ll tell you first. We may also shut the service
        down; if we do, we&apos;ll give at least 30 days&apos; notice where we can, so you can retrieve your
        bookmarks.
      </p>

      <h2>Third-party services</h2>
      <p>
        The service relies on others, including Clerk, Supabase, Vercel, AI providers, and the websites you save.
        Their terms apply to your use of them, and we aren&apos;t responsible for their content, availability or
        actions.
      </p>

      <h2>No warranty</h2>
      <p>
        Auto Bookmark is provided &ldquo;as is&rdquo; and &ldquo;as available&rdquo;, without warranties of any
        kind, whether express or implied, including fitness for a particular purpose. We don&apos;t promise the
        service will be uninterrupted or error-free, that every page can be saved or summarized, or that your data
        will never be lost. Keep your own copies of anything you can&apos;t afford to lose.
      </p>

      <h2>Limitation of liability</h2>
      <p>
        To the fullest extent the law allows, we aren&apos;t liable for any indirect, incidental, special,
        consequential or punitive damages, or for lost data, profits or opportunities, arising from your use of the
        service. Our total liability for any claim relating to the service is limited to the greater of the amount
        you paid us in the 12 months before the claim and USD 50. Nothing in these terms limits liability that
        can&apos;t be limited by law.
      </p>

      <h2>Indemnity</h2>
      <p>
        If someone brings a claim against us because of content you saved or your breach of these terms, you agree
        to cover the reasonable costs and losses that result, to the extent the law allows.
      </p>

      <h2>Changes to these terms</h2>
      <p>
        We may update these terms. We&apos;ll change the date at the top and, for significant changes, tell you in
        the app or by email before they take effect. If you keep using the service after that, you accept the new
        terms.
      </p>

      <h2>Governing law</h2>
      <p>
        These terms are governed by the laws of Bangladesh, and disputes will be handled by the courts of
        Bangladesh. If you live in a country whose consumer protection laws give you rights that can&apos;t be
        waived, those rights still apply.
      </p>

      <h2>General</h2>
      <p>
        If any part of these terms can&apos;t be enforced, the rest still applies. If we don&apos;t enforce a part
        right away, we haven&apos;t given up the right to do so later. These terms and the Privacy Policy are the
        whole agreement between you and us about the service.
      </p>

      <h2>Contact</h2>
      <p>
        Questions about these terms? Email <ContactEmail />.
      </p>
    </LegalPage>
  );
}

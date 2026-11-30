import type { Metadata } from "next";
import Link from "next/link";
import { ContactEmail, LegalPage } from "@/components/legal-page";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description: "What Auto Bookmark collects, why, who else handles it, and how to delete it.",
  alternates: { canonical: "/privacy" },
};

export default function PrivacyPage() {
  return (
    <LegalPage title="Privacy Policy">
      <p>
        Auto Bookmark (&ldquo;Auto Bookmark&rdquo;, &ldquo;we&rdquo;, &ldquo;us&rdquo;) is a bookmarking service made
        up of the web app at <a href="https://auto-bookmark.zh0.dev">auto-bookmark.zh0.dev</a> and the Auto
        Bookmark browser extension. It is run by an individual developer based in Bangladesh. This policy explains
        what we collect, why, who else handles it, and how you can remove it. Questions go to <ContactEmail />.
      </p>

      <h2>The short version</h2>
      <ul>
        <li>We store what you save so we can summarize, file and search it for you.</li>
        <li>
          To summarize and search, the text of what you save is sent to an AI provider: the one whose key you add, or
          Google if you haven&apos;t added one.
        </li>
        <li>We don&apos;t sell your data, show ads, or use analytics or tracking tools.</li>
        <li>You can delete any bookmark, or everything, at any time.</li>
      </ul>

      <h2>What we collect</h2>

      <h3>Your account</h3>
      <p>
        Sign-in is handled by Clerk, using Google or your email address. Clerk holds your name, email address and, if
        you sign in with Google, your Google profile picture. Our server reads your name and email address only to
        show which account the browser extension is connected to. We never see your Google password.
      </p>

      <h3>What you save</h3>
      <p>For each bookmark we store:</p>
      <ul>
        <li>its address, title, description, author, site name, preview image address and publish date;</li>
        <li>
          a plain-text copy of the page or post, or of a video&apos;s description and transcript (up to 50,000
          characters), which powers search and the reader view;
        </li>
        <li>text you highlighted when saving, and notes you add;</li>
        <li>the AI-written summary, key points and tags, and the category it&apos;s filed under;</li>
        <li>search data derived from the above (a keyword index and an AI-generated &ldquo;embedding&rdquo; vector);</li>
        <li>
          when you saved, read or starred it, its processing status, and the result of the last check on whether the
          link still works.
        </li>
      </ul>
      <p>We also store the categories you or the AI create, with their names, descriptions and colors.</p>

      <h3>Your AI key</h3>
      <p>
        If you add your own AI provider key on the AI settings page, we store it encrypted (AES-256-GCM), together
        with the provider, the model you chose and the key&apos;s last four characters so you can tell which key is
        saved. The key is never sent back to your browser, and it&apos;s used only to process your own bookmarks.
      </p>

      <h3>Extension access keys</h3>
      <p>
        When you connect the extension, we create an access key for it. We store only a one-way hash of the key, its
        name, and when it was created and last used.
      </p>

      <h3>Imports and sharing</h3>
      <p>
        When you import a bookmarks file, it&apos;s read in your browser. Only the links are sent to us, with their
        titles, folder names (which become tags), dates saved and read state. When you share something to Auto
        Bookmark from your phone, we receive the link, title and any shared text, which becomes the bookmark&apos;s
        note.
      </p>

      <h3>Technical data</h3>
      <p>
        Like any website, our hosting provider records requests to the service, including your IP address, browser
        type and the address requested. These logs are kept for a short time to run and secure the service. When
        something fails, our error logs may include your account ID.
      </p>

      <h3>Cookies and local storage</h3>
      <p>
        We use only what the service needs: Clerk&apos;s cookies to keep you signed in, a cookie that remembers
        whether the sidebar is open, and your browser&apos;s local storage to remember your light or dark theme. We
        don&apos;t use advertising, analytics or tracking cookies.
      </p>

      <h2>Google user data</h2>
      <p>If you choose &ldquo;Continue with Google&rdquo;, Auto Bookmark uses Google only to sign you in.</p>
      <ul>
        <li>
          <strong>What we access:</strong> your name, email address, profile picture and Google account ID, through
          Google&apos;s standard sign-in permissions (openid, email and profile). We don&apos;t ask for access to
          your Gmail, Drive, contacts, calendar or any other Google data.
        </li>
        <li>
          <strong>How we use it:</strong> to create your account, sign you in, and show which account you&apos;re
          using in the app and the browser extension.
        </li>
        <li>
          <strong>Storage and protection:</strong> it&apos;s held by Clerk, our sign-in provider, and sent only over
          encrypted connections.
        </li>
        <li>
          <strong>Sharing:</strong> we don&apos;t sell it, use it for advertising, send it to AI providers, or use it
          to train AI models. It&apos;s shared only with Clerk, to provide sign-in.
        </li>
        <li>
          <strong>Deletion:</strong> email <ContactEmail /> to delete your account and this data. You can also remove
          Auto Bookmark&apos;s access at any time in your{" "}
          <a href="https://myaccount.google.com/connections">Google account settings</a>.
        </li>
      </ul>
      <p>
        Auto Bookmark&apos;s use and transfer of information received from Google APIs adheres to the{" "}
        <a href="https://developers.google.com/terms/api-services-user-data-policy">
          Google API Services User Data Policy
        </a>
        , including the Limited Use requirements.
      </p>

      <h2>The browser extension</h2>
      <p>The extension asks for access to the pages you visit so it can:</p>
      <ul>
        <li>
          <strong>Save the page you choose.</strong> When you click the extension, or use its shortcut or menu, it
          reads the page as it appears to you, including pages you&apos;re signed in to, and sends it to us. We keep
          the text and details listed above, not the page&apos;s full code. On X, Instagram and Facebook, saving a
          single post sends only that post&apos;s link, text, author and image.
        </li>
        <li>
          <strong>Show whether a page is already saved.</strong> While the extension is connected, it sends the
          address of each web page you open, and of posts shown in your X, Instagram and Facebook feeds, to our
          server to check against your library, so it can show a ✓. We don&apos;t store these addresses or keep a
          browsing history; they pass only through the short-lived request logs described above.
        </li>
        <li>
          <strong>Add save buttons</strong> to posts on X, Instagram and Facebook.
        </li>
      </ul>
      <p>
        The extension stores its access key and the app&apos;s address in your browser. Uninstalling it removes
        both. The extension&apos;s use of the information it collects complies with the Chrome Web Store User Data
        Policy, including its Limited Use requirements: it&apos;s used only to provide these features, never sold,
        and never used for advertising.
      </p>

      <h2>How we use your information</h2>
      <ul>
        <li>to save, summarize, categorize and search your bookmarks, and answer questions about them;</li>
        <li>
          to check your saved links for dead pages: roughly once a month, our server requests each saved link to see
          whether it still exists;
        </li>
        <li>to keep the service secure and working, and to fix problems;</li>
        <li>to reply when you contact us.</li>
      </ul>
      <p>
        We don&apos;t sell your information, use it for advertising, or use it to train AI models. We don&apos;t
        look at your library except when you ask us to help with a problem or when the law requires it.
      </p>

      <h2>AI processing</h2>
      <p>To do its job, Auto Bookmark sends parts of your library to an AI provider:</p>
      <ul>
        <li>
          <strong>When you save something:</strong> its address, title, author, site, description, the text you
          highlighted, up to 14,000 characters of its text, and the names and descriptions of your categories.
        </li>
        <li>
          <strong>To make it searchable:</strong> its title, author, summary, key points, tags, note and the start of
          its text.
        </li>
        <li>
          <strong>When you re-file bookmarks:</strong> each one&apos;s title, address, tags and summary.
        </li>
        <li>
          <strong>When you search or ask a question:</strong> what you typed, your category names, and, for
          questions, the titles, summaries, key points, tags and notes of up to eight matching bookmarks.
        </li>
      </ul>
      <p>
        <strong>If you add your own key,</strong> this goes to the provider you picked (OpenAI, Anthropic, Google,
        Groq or OpenRouter) under your account with them, and their terms and privacy policy apply. OpenRouter
        forwards requests to the model&apos;s maker.
      </p>
      <p>
        <strong>If you haven&apos;t added a key,</strong> we process your bookmarks with our own Google Gemini API
        key, and Google handles the data under the{" "}
        <a href="https://ai.google.dev/gemini-api/terms">Gemini API Additional Terms of Service</a>. On Google&apos;s
        unpaid tier, those terms allow Google to use submitted content to improve its products. If you&apos;d rather
        avoid that, add your own key.
      </p>
      <p>AI-written summaries, tags and answers can be wrong. Check the original when it matters.</p>

      <h2>Who else handles your information</h2>
      <ul>
        <li>
          <strong>Clerk</strong> (sign-in and accounts), in the United States.
        </li>
        <li>
          <strong>Supabase</strong> (database), which stores your library in Singapore.
        </li>
        <li>
          <strong>Vercel</strong> (hosting), which runs our server in Singapore and delivers pages through its global
          network.
        </li>
        <li>
          <strong>Your AI provider, or Google</strong>, as described above.
        </li>
        <li>
          <strong>The sites you save.</strong> When you add a link in the web app, refresh a saved copy, or a link is
          checked, our server requests the page from its site. For YouTube videos and posts on X, it also uses
          YouTube&apos;s and X&apos;s public embed services and YouTube&apos;s captions. These requests come from our
          server and don&apos;t identify you.
        </li>
        <li>
          <strong>Images and videos.</strong> Preview images load in your browser directly from the sites they came
          from, without telling them which page you&apos;re on. YouTube videos play through YouTube&apos;s
          privacy-enhanced player (youtube-nocookie.com).
        </li>
      </ul>
      <p>
        We may also share information if the law requires it, to protect the rights and safety of our users or
        others, or with a successor if Auto Bookmark is ever transferred, in which case this policy would continue
        to apply to your information.
      </p>

      <h2>Where your data is processed</h2>
      <p>
        Your library is stored in Singapore. Clerk and some AI providers process data in the United States and other
        countries. By using Auto Bookmark, you understand that your information is processed outside the country you
        live in, where data protection laws may differ.
      </p>

      <h2>How long we keep it, and deleting it</h2>
      <p>We keep your library for as long as you have an account, until you delete it. You can:</p>
      <ul>
        <li>delete any bookmark or category, which removes it right away;</li>
        <li>
          remove your AI key on the <Link href="/settings">AI settings</Link> page;
        </li>
        <li>
          disconnect extensions on the <Link href="/extension">Browser extension</Link> page;
        </li>
        <li>
          delete everything with <strong>Start over</strong> on the <Link href="/import">Import bookmarks</Link> page:
          all bookmarks, categories, extension access keys and your AI key.
        </li>
      </ul>
      <p>
        Deleting your sign-in account doesn&apos;t delete your library by itself, so use <strong>Start over</strong>{" "}
        first, or email us at <ContactEmail /> and we&apos;ll delete both your account and your library within 30
        days. Deleted data may remain in our providers&apos; backups for a short time before it&apos;s overwritten.
      </p>

      <h2>Security</h2>
      <p>
        All traffic is encrypted with HTTPS. AI keys are encrypted, extension access keys are stored only as hashes,
        our database can&apos;t be reached through Supabase&apos;s public API, and every request is limited to the
        signed-in account&apos;s own data. No system is perfectly secure, though. If we learn of a breach that
        affects you, we&apos;ll tell you.
      </p>

      <h2>Your rights</h2>
      <p>
        Depending on where you live (for example, under the GDPR in the EU and UK), you may have the right to access,
        correct, delete or get a copy of your information, to object to or restrict how we process it, and to
        withdraw consent. Most of this you can do yourself in the app; for anything else, email us at{" "}
        <ContactEmail /> and we&apos;ll respond within 30 days. You may also complain to your local data protection
        authority.
      </p>
      <p>
        Where the GDPR applies, we process your information to provide the service you asked for (performance of a
        contract), and to keep it secure and working (our legitimate interests).
      </p>

      <h2>Children</h2>
      <p>
        Auto Bookmark isn&apos;t meant for anyone under 16, and we don&apos;t knowingly collect information from
        them. If you believe a child has given us information, contact us and we&apos;ll delete it.
      </p>

      <h2>Changes to this policy</h2>
      <p>
        If we change this policy, we&apos;ll update the date at the top. For significant changes, we&apos;ll let you
        know in the app or by email before they take effect.
      </p>

      <h2>Contact</h2>
      <p>
        For privacy questions or requests, email <ContactEmail />.
      </p>
    </LegalPage>
  );
}

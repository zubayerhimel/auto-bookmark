import { ClerkProvider } from "@clerk/nextjs";
import { shadcn } from "@clerk/ui/themes";
import type { Metadata, Viewport } from "next";
import { NuqsAdapter } from "nuqs/adapters/next/app";
import { Google_Sans, Google_Sans_Code } from "next/font/google";
import { ThemeProvider } from "@/components/theme-provider";
import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import "./globals.css";

const googleSans = Google_Sans({ variable: "--font-google-sans", subsets: ["latin"] });
const googleSansCode = Google_Sans_Code({ variable: "--font-google-sans-code", subsets: ["latin"] });

const description =
  "Save pages, posts on X and YouTube videos in one click. AI summarizes and files them; find them again by describing them.";

export const metadata: Metadata = {
  metadataBase: new URL("https://auto-bookmark.zh0.dev"),
  title: { default: "Auto Bookmark", template: "%s · Auto Bookmark" },
  description,
  applicationName: "Auto Bookmark",
  keywords: ["bookmarks", "bookmark manager", "AI", "read later", "YouTube", "X", "Chrome extension", "semantic search"],
  openGraph: {
    type: "website",
    siteName: "Auto Bookmark",
    title: "Auto Bookmark: save anything once, find it by describing it",
    description,
    url: "/",
    locale: "en_US",
  },
  twitter: {
    card: "summary_large_image",
    title: "Auto Bookmark: save anything once, find it by describing it",
    description,
  },
  appleWebApp: { title: "Auto Bookmark", statusBarStyle: "default" },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f5f5f5" },
    { media: "(prefers-color-scheme: dark)", color: "#000000" },
  ],
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={cn("antialiased", googleSans.variable, googleSansCode.variable)} suppressHydrationWarning>
      <body className="min-h-dvh">
        <ThemeProvider>
          <ClerkProvider
            signInUrl="/sign-in"
            signUpUrl="/sign-up"
            signInFallbackRedirectUrl="/library"
            signUpFallbackRedirectUrl="/library"
            appearance={{ theme: shadcn, variables: { colorInput: "var(--card)" } }}
          >
            <NuqsAdapter>
              <TooltipProvider>{children}</TooltipProvider>
            </NuqsAdapter>
            <Toaster position="top-center" />
          </ClerkProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}

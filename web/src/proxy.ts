import { clerkMiddleware } from "@clerk/nextjs/server";

// Lets Clerk read the session on every request. Each page, route handler and server action
// checks auth for itself (see lib/session.ts). The sign-in URLs are set here, not only via env vars,
// so signed-out visitors always land on our own pages rather than Clerk's hosted ones.
export default clerkMiddleware({ signInUrl: "/sign-in", signUpUrl: "/sign-up" });

export const config = {
  matcher: [
    "/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)",
    "/(api|trpc)(.*)",
  ],
};

// Route protection at the edge. We build a NextAuth instance from the
// edge-safe `authConfig` (no Prisma) purely to read the session cookie and run
// the `authorized` callback, which redirects unauthenticated users away from
// protected routes to the sign-in page.
import NextAuth from "next-auth";

import { authConfig } from "./auth.config";

export const { auth: middleware } = NextAuth(authConfig);

export const config = {
  // Run on everything except Next internals, the auth API, and static assets.
  matcher: ["/((?!api/auth|_next/static|_next/image|favicon.ico).*)"],
};

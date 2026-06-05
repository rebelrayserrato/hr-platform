// Route protection at the edge. We build a NextAuth instance from the
// edge-safe `authConfig` (no Prisma) purely to read the session cookie and run
// the `authorized` callback, which redirects unauthenticated users away from
// protected routes to the sign-in page.
import NextAuth, { type NextAuthResult } from "next-auth";

import { authConfig } from "./auth.config";

// Annotate to keep the inferred type portable (see note in auth.ts re: TS2742).
const nextAuth: NextAuthResult = NextAuth(authConfig);
export const middleware: NextAuthResult["auth"] = nextAuth.auth;

export const config = {
  // Run on everything except Next internals, the auth API, and static assets.
  matcher: ["/((?!api/auth|_next/static|_next/image|favicon.ico).*)"],
};

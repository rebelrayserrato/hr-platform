import type { NextAuthConfig } from "next-auth";

// Edge-safe Auth.js base config.
//
// This file is imported by the Next.js middleware, which runs on the Edge
// runtime and therefore must not pull in Prisma or any Node-only dependency.
// Keep it free of database access and provider implementations: those live in
// `auth.ts`, which composes this config for the Node runtime (route handler and
// server-side `auth()`).
const PROTECTED_PREFIXES = ["/dashboard", "/me", "/no-org"];

export const authConfig = {
  pages: {
    signIn: "/signin",
  },
  providers: [
    // Concrete providers (Credentials, OAuth/SSO) are added in `auth.ts`.
  ],
  callbacks: {
    // Gate protected routes from the middleware. Returning `false` redirects an
    // unauthenticated visitor to the `signIn` page above.
    authorized({ auth, request: { nextUrl } }) {
      const isLoggedIn = !!auth?.user;
      const isProtected = PROTECTED_PREFIXES.some(
        (prefix) =>
          nextUrl.pathname === prefix ||
          nextUrl.pathname.startsWith(`${prefix}/`),
      );
      if (isProtected) return isLoggedIn;
      return true;
    },
  },
} satisfies NextAuthConfig;

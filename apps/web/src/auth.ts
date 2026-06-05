import { findUserByEmail, membershipsForUser } from "@hr/db";
import NextAuth, { type NextAuthResult } from "next-auth";
import Credentials from "next-auth/providers/credentials";

import { authConfig } from "./auth.config";
import { devLoginSchema } from "./lib/validation";

// Full Auth.js setup for the Node runtime (route handler + server `auth()`).
//
// Session strategy is JWT: the user's identity and resolved org context live in
// a signed token, so we add no Auth.js database tables and the tenant RLS
// migrations stay the source of truth for the schema. The upgrade path to an
// enterprise IdP (WorkOS/Clerk for SSO/SAML, per ADR-0002) replaces the
// provider below without touching the session/callback wiring.
//
// SECURITY: the only provider today is a DEV-ONLY email login (no password),
// guarded by `devLoginEnabled()`. It refuses to run in production. Add a real
// provider (hashed-password Credentials or OAuth/SSO) before any non-local use.

/** Dev email-only login is allowed only outside production and behind a flag. */
function devLoginEnabled(): boolean {
  return (
    process.env.NODE_ENV !== "production" &&
    process.env.AUTH_DEV_LOGIN === "true"
  );
}

// `NextAuthResult` annotations are required: without them tsc infers a return
// type that names an internal `next-auth/lib` path, which isn't portable (TS2742).
const nextAuth: NextAuthResult = NextAuth({
  ...authConfig,
  session: { strategy: "jwt" },
  providers: [
    Credentials({
      id: "dev-login",
      name: "Dev login (email only)",
      credentials: {
        email: { label: "Email", type: "email" },
      },
      async authorize(credentials) {
        if (!devLoginEnabled()) return null;
        const parsed = devLoginSchema.safeParse(credentials);
        if (!parsed.success) return null;

        const user = await findUserByEmail(parsed.data.email);
        if (!user) return null;
        return { id: user.id, email: user.email, name: user.name };
      },
    }),
  ],
  callbacks: {
    ...authConfig.callbacks,
    // Runs with `user` set only at sign-in; that is the one place we hit the DB.
    // We resolve the user's memberships once and cache the org context on the
    // token, so later requests (including the Edge middleware) read it for free.
    async jwt({ token, user }) {
      if (user?.id) {
        const memberships = await membershipsForUser(user.id);
        token.uid = user.id;
        token.memberships = memberships;
        // Default the active org to the user's first membership. A future
        // org-switcher can update this claim per the user's selection.
        token.activeOrgId = memberships[0]?.organizationId ?? null;
      }
      return token;
    },
    session({ session, token }) {
      if (token.uid) session.user.id = token.uid;
      session.activeOrgId = token.activeOrgId ?? null;
      session.memberships = token.memberships ?? [];
      return session;
    },
  },
});

// Each export is annotated via NextAuthResult["..."]; without the explicit type
// tsc tries to name next-auth's internal lib types by relative path (TS2742),
// which is not portable across the workspace.
export const handlers: NextAuthResult["handlers"] = nextAuth.handlers;
export const auth: NextAuthResult["auth"] = nextAuth.auth;
export const signIn: NextAuthResult["signIn"] = nextAuth.signIn;
export const signOut: NextAuthResult["signOut"] = nextAuth.signOut;

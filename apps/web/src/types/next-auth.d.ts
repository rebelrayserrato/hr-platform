// Augment Auth.js types so the session and JWT carry our org context
// (the user's id plus their resolved Membership records).
import type { UserMembership } from "@hr/db";
import type { DefaultSession } from "next-auth";

declare module "next-auth" {
  interface Session {
    user: {
      id: string;
    } & DefaultSession["user"];
    /** Active organization for this session, or null if the user has none. */
    activeOrgId: string | null;
    /** Every org the user belongs to, with role — drives the org switcher. */
    memberships: UserMembership[];
  }
}

// JWT lives in `@auth/core/jwt`; `next-auth/jwt` only re-exports it, so we
// augment the source module for declaration merging to take effect.
declare module "@auth/core/jwt" {
  interface JWT {
    uid?: string;
    activeOrgId?: string | null;
    memberships?: UserMembership[];
  }
}

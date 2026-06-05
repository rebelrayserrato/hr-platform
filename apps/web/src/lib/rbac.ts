// Role-based access control helpers (RAYAAAA-13). RBAC is enforced server-side
// in every protected Server Component / action — the middleware only checks that
// a user is signed in; it does not know roles. These helpers read the role from
// the session's resolved memberships (set at sign-in).
import "server-only";

import { redirect } from "next/navigation";

import type { UserMembership } from "@hr/db";

import { requireSession } from "./session";

export interface ActiveContext {
  userId: string;
  email: string;
  organizationId: string;
  membership: UserMembership;
}

/**
 * Require a signed-in user with a resolved active organization. Redirects to
 * sign-in if unauthenticated, or to /no-org if the user belongs to no tenant.
 */
export async function requireOrgContext(): Promise<ActiveContext> {
  const session = await requireSession();
  const orgId = session.activeOrgId;
  const membership = session.memberships.find(
    (m) => m.organizationId === orgId,
  );
  if (!orgId || !membership) redirect("/no-org");
  return {
    userId: session.user.id,
    email: session.user.email ?? "",
    organizationId: orgId,
    membership,
  };
}

/**
 * Require an ADMIN in the active organization. Non-admins are redirected to
 * their own employee view rather than shown a roster they cannot manage.
 */
export async function requireAdmin(): Promise<ActiveContext> {
  const ctx = await requireOrgContext();
  if (ctx.membership.role !== "ADMIN") redirect("/me");
  return ctx;
}

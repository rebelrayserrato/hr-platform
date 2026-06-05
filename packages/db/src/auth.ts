// Identity bootstrap for authentication.
//
// Auth has a chicken-and-egg problem with multi-tenancy: to resolve which
// organization a request belongs to, we must first read the signed-in user's
// memberships — but we don't yet know an `organizationId`, so we cannot go
// through the tenant-scoped `withOrg` wrapper. This module is the single
// sanctioned exception, and it is deliberately narrow:
//
//   - `users` is a GLOBAL identity table (not tenant-scoped, no RLS), so reading
//     a user by email/id needs no special handling.
//   - `memberships` IS tenant-scoped and protected by FORCE RLS that fails
//     closed. To read one user's memberships before any org context exists, we
//     set the `app.auth_user` session variable; an additive, SELECT-only RLS
//     policy (see prisma migration `*_auth_membership_bootstrap`) exposes only
//     the rows whose `userId` matches that variable. The bypass is therefore
//     scoped to exactly the user the session asserts — it cannot read other
//     users' memberships, and it grants no write access.
//
// Everything else must continue to flow through `withOrg`.
import type { Role } from "@prisma/client";

import { prisma } from "./index";

// Mirrors the id guard in tenant.ts: cuid()/cuid2 charset. The id is always
// passed as a bound parameter (never concatenated), but we fail fast on input
// that isn't an id-shaped token.
const ID_PATTERN = /^[A-Za-z0-9_-]{1,64}$/;

/** A user's membership in one organization, with org display fields attached. */
export interface UserMembership {
  organizationId: string;
  role: Role;
  organizationSlug: string;
  organizationName: string;
}

/**
 * Look up a global user identity by email. Returns `null` if no user exists.
 * `users` is not tenant-scoped, so this needs no org context.
 */
export function findUserByEmail(email: string) {
  return prisma.user.findUnique({ where: { email } });
}

/**
 * Resolve every organization membership for a user, for auth/session bootstrap.
 *
 * Runs in a transaction that sets the transaction-local `app.auth_user`
 * variable so the bootstrap RLS policy exposes only this user's membership
 * rows. Read-only by construction.
 */
export function membershipsForUser(userId: string): Promise<UserMembership[]> {
  if (!ID_PATTERN.test(userId)) {
    throw new Error("membershipsForUser: invalid userId");
  }

  return prisma.$transaction(async (tx) => {
    // `true` => SET LOCAL semantics: scoped to this transaction only.
    await tx.$executeRaw`SELECT set_config('app.auth_user', ${userId}, true)`;
    const memberships = await tx.membership.findMany({
      where: { userId },
      orderBy: { createdAt: "asc" },
      include: { organization: { select: { slug: true, name: true } } },
    });
    return memberships.map((m) => ({
      organizationId: m.organizationId,
      role: m.role,
      organizationSlug: m.organization.slug,
      organizationName: m.organization.name,
    }));
  });
}

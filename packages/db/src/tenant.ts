// Tenant-scoped data access for the HR platform.
//
// This is the ONLY supported way to read or write tenant-scoped tables. It runs
// the caller's work inside a transaction and binds the PostgreSQL session
// variable `app.current_org`, which our Row-Level Security policies key on (see
// the RLS migration in prisma/migrations). Because the variable is set with
// transaction-local scope on the same pooled connection that runs the queries,
// isolation holds even under connection pooling.
//
// Defense in depth (see docs/adr/0003-multi-tenancy-model.md):
//   - Application layer: callers go through `withOrg`, never the raw `prisma`
//     client, for tenant data.
//   - Database layer: RLS fails closed — if `app.current_org` is unset, the
//     policies match no rows, so a missed `withOrg` cannot leak across tenants.
import { Prisma } from "@prisma/client";

import { prisma } from "./index";

/**
 * A Prisma client scoped to a single tenant. It is a transaction client, so it
 * intentionally lacks `$transaction`/`$connect` — all work for one tenant runs
 * within the single transaction opened by {@link withOrg}.
 */
export type TenantClient = Prisma.TransactionClient;

// cuid()/cuid2 charset guard. organizationId is interpolated as a bound
// parameter (never string-concatenated), but we still reject anything that
// isn't an id-shaped token to fail fast on obviously bad input.
const ORG_ID_PATTERN = /^[A-Za-z0-9_-]{1,64}$/;

/**
 * Run `fn` with a tenant-scoped Prisma client. All queries issued through the
 * provided client are confined to `organizationId` by RLS.
 *
 * @example
 * const employees = await withOrg(orgId, (db) =>
 *   db.employee.findMany({ orderBy: { lastName: "asc" } }),
 * );
 */
export function withOrg<T>(
  organizationId: string,
  fn: (db: TenantClient) => Promise<T>,
): Promise<T> {
  if (!ORG_ID_PATTERN.test(organizationId)) {
    throw new Error("withOrg: invalid organizationId");
  }

  return prisma.$transaction(async (tx) => {
    // `true` => set the value for this transaction only (SET LOCAL semantics).
    await tx.$executeRaw`SELECT set_config('app.current_org', ${organizationId}, true)`;
    return fn(tx);
  });
}

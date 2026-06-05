// Organization provisioning — the one tenant-creating operation.
//
// Creating a tenant is inherently a pre-tenant action: there is no
// `organizationId` yet, so it cannot flow through `withOrg`. But the
// `organizations` table has FORCE RLS gated on `app.current_org` (see the init
// migration), which would block an unscoped INSERT. We resolve this without
// weakening isolation: we generate the new org id up front, then open a
// transaction that sets `app.current_org` to that id. The tenant_isolation
// policy's `WITH CHECK (id = current_org)` therefore passes for the INSERT (and
// for the RETURNING SELECT), while every other tenant's rows stay invisible.
//
// The first admin user + membership are created inside the same transaction, so
// org creation and its owner are atomic.
import { randomUUID } from "node:crypto";

import { prisma } from "./index";

export interface ProvisionOrganizationInput {
  organizationName: string;
  /** URL-safe unique slug for the tenant. */
  organizationSlug: string;
  adminEmail: string;
  adminName?: string | null;
}

export interface ProvisionOrganizationResult {
  organizationId: string;
  userId: string;
}

/**
 * Create a new organization with its first ADMIN user, atomically. The admin
 * `User` is a global identity (upserted by email), bound to the new org by an
 * ADMIN `Membership`. Returns the new ids so a caller can sign the admin in.
 */
export function provisionOrganization(
  input: ProvisionOrganizationInput,
): Promise<ProvisionOrganizationResult> {
  // Pre-generate the id so we can scope the transaction to it before inserting.
  // randomUUID() is id-shaped ([A-Za-z0-9-]) and passes the @hr/db id guards.
  const organizationId = randomUUID();

  return prisma.$transaction(async (tx) => {
    // SET LOCAL semantics (transaction-scoped). Lets RLS admit this org's rows.
    await tx.$executeRaw`SELECT set_config('app.current_org', ${organizationId}, true)`;

    await tx.organization.create({
      data: {
        id: organizationId,
        name: input.organizationName,
        slug: input.organizationSlug,
      },
    });

    // `users` is a global identity table (no RLS): upsert so re-using an email
    // across orgs reuses the same login identity.
    const user = await tx.user.upsert({
      where: { email: input.adminEmail },
      update: {},
      create: { email: input.adminEmail, name: input.adminName ?? null },
    });

    await tx.membership.create({
      data: { organizationId, userId: user.id, role: "ADMIN" },
    });

    return { organizationId, userId: user.id };
  });
}

# ADR 0003: Multi-tenancy and data isolation model

- Status: Accepted
- Date: 2026-06-02
- Deciders: Founding Engineer

## Context

The platform serves multiple client organizations, each with sensitive employee
PII. A cross-tenant data leak is the single worst failure mode for an HR product.
We need strong isolation without the operational cost of a database-per-tenant
fleet at this stage.

Options considered:

1. **Database-per-tenant** — strongest isolation, heavy ops (migrations,
   provisioning, connection sprawl); premature for early stage.
2. **Schema-per-tenant** — moderate isolation, awkward migrations across many
   schemas, connection-pool complexity.
3. **Shared schema, tenant-per-row (`organizationId`)** — simplest to operate,
   isolation must be enforced in code and DB.

## Decision

Use **shared-schema, tenant-per-row** keyed on `organizationId`, with
**defense in depth**:

1. **Application layer** — all tenant-scoped data access goes through a
   tenant-scoped wrapper around Prisma that injects `organizationId`. Direct use
   of the raw client for tenant tables is disallowed by convention and review.
2. **Database layer** — PostgreSQL **Row-Level Security (RLS)** policies on every
   tenant-scoped table, gated on a per-request `app.current_org` session setting.
   Even a buggy query or leaked connection cannot read another tenant's rows.

RBAC is modeled via `Membership(userId, organizationId, role)` so a user can
belong to multiple organizations with distinct roles.

## Consequences

- Cheap to operate now; clean migration path to schema/DB-per-tenant later for a
  premium isolation tier, because the tenant key already partitions all data.
- RLS adds a hard backstop independent of application correctness — appropriate
  for sensitive HR data.
- Requires discipline: every new tenant-scoped table must (a) carry
  `organizationId` and (b) ship an RLS policy in the same migration. This will be
  enforced via review checklist and, later, an automated test.
- Some queries get marginally more complex; acceptable for the isolation gained.

## Follow-ups

- Implement the tenant-scoped Prisma wrapper in `@hr/db`.
- Add the RLS migration and a test that proves cross-tenant reads are blocked.

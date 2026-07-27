# ADR 0005: Axarium module boundary and company-scoped isolation

- Status: Accepted
- Date: 2026-07-26
- Deciders: Founding Engineer

## Context

Axarium is an agent control plane (companies, agents, issues, runs, costs,
approvals) being built as a NEW module inside this existing Next.js app, in
parallel with the live HR product. Two questions had to be settled before any
schema landed:

1. **Where does it live** relative to the HR site, so the two workstreams do
   not collide and production stays untouched?
2. **How is its multi-tenancy enforced**, given the HR site already has a
   tenant model (`organizationId` + PostgreSQL RLS, see ADR-0003)?

Axarium's tenant is a `companyId` (an `AxCompany`), which is a distinct concept
from the HR `organizationId`. Reusing the HR RLS session variable
(`app.current_org`) for a different tenant axis would conflate the two and risk
a leak across product lines.

## Decision

**Module boundary (Conway's Law).** Axarium is a folder/module split, not a
separate service:

- Prisma models are prefixed `Ax*` and mapped to `ax_*` tables in the shared
  schema. No existing HR model or route is modified.
- API route handlers live under `apps/web/src/app/api/axarium/…`; server logic
  under `apps/web/src/lib/axarium/…`.
- This is a reversible choice — no one-way doors. Extraction to its own
  service/database later remains open.

**Company-scoped isolation (application layer).** Every `Ax*` table carries
`companyId`. Isolation is enforced in the service layer, not via the HR RLS
policies:

- `authz.ts#requireCompanyAccess` verifies the authenticated principal holds an
  `AxMembership` for the `companyId` in the request path.
- Every referenced entity (manager, parent, assignee, …) is loaded with a
  `companyId`-filtered query. A reference to another company cannot resolve, so
  cross-company references are rejected (422) and every read/write is
  company-filtered by construction (parent spec rule 9). Entities loaded
  elsewhere are guarded by `assertSameCompany` (403).
- `AxMembership.userId` is a **logical** reference to `users.id` (no Prisma
  relation), so the live HR `User` model is untouched.

Services take an injected `AxDb` client rather than importing the singleton, so
the company-scoping logic is unit-testable without a live database (see
`isolation.test.ts`).

## Consequences

- Clean separation: HR RLS remains the single source of truth for HR tenancy;
  Axarium owns its own scoping and can evolve independently.
- The application layer is the enforcement point for Axarium. A future hardening
  step could add RLS policies on `ax_*` tables keyed on a `companyId` session
  variable for defense in depth; the `companyId` columns are already in place.
- Anything touching secrets/auth/adapter access in later Axarium waves is a
  security-review gate, consistent with existing policy.

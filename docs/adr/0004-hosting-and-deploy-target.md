# ADR 0004: Git host, hosting, and deploy target

- Status: Proposed
- Date: 2026-06-02
- Deciders: Founding Engineer (recommendation) + CEO (accounts/budget approval)

## Context

The monorepo skeleton is committed locally (RAYAAAA-2) but has no Git remote
and no hosting target. We need to choose:

1. **Git host** — where the repo lives, what CI runs against, and the source of
   truth for branch protection and PR review.
2. **Application hosting** — where the Next.js app runs.
3. **Managed Postgres** — a production database that supports the multi-tenancy
   model in [ADR 0003](0003-multi-tenancy-model.md) (PostgreSQL Row-Level
   Security, per-request `app.current_org`).

Constraints that shape the choice:

- Small team (initially one engineer + agents). Operational simplicity and a
  short path from commit → preview → production matter more than infra control.
- Stack is **Next.js 15 + Prisma + PostgreSQL 16** ([ADR 0002](0002-initial-tech-stack.md)).
- Sensitive HR/PII data: we need a provider whose Postgres supports RLS and that
  offers a credible compliance posture (SOC 2, encryption at rest, EU/region
  pinning, signed DPAs) as we move toward enterprise customers.
- CI is already specified as **GitHub Actions** in ADR 0002.

## Options considered

### Git host
- **GitHub** — CI is already GitHub Actions; largest ecosystem; native Vercel
  integration; required branch protection + required-checks; OIDC for
  keyless cloud auth later. **Recommended.**
- GitLab / Bitbucket — viable, but would mean re-targeting CI and lose the
  zero-config Vercel + Actions path. No advantage for us today.

### Application hosting + Postgres
- **Option A — Vercel + Neon (managed Postgres).** First-party Next.js platform;
  per-PR preview deployments out of the box; Neon adds serverless Postgres with
  **database branching** (a throwaway branch per preview/migration test) and
  supports RLS. Lowest ops burden; fastest to production.
- **Option B — Vercel + Supabase.** Similar DX; Supabase bundles auth/storage we
  do not need yet (we use Auth.js per ADR 0002) and is a heavier surface area.
- **Option C — Single cloud (AWS or Fly.io).** Most control and a single bill;
  but we own containers, networking, Postgres operation, preview environments,
  and secrets plumbing. Premature operational cost for a one-person team.

## Decision (proposed)

1. **Git host: GitHub**, repo in a company-owned GitHub organization, default
   branch `main` with branch protection (require PR + passing CI; no direct
   pushes to `main`).
2. **Hosting: Vercel** for the Next.js app, with per-PR preview deployments.
3. **Database: Neon** managed PostgreSQL (Option A), using Neon branching for
   preview/migration testing; RLS policies per ADR 0003 enforced in-cluster.

Rationale: Option A gives the shortest, lowest-risk path from the current
skeleton to a deployed, preview-per-PR product, keeps us on managed Postgres
with RLS intact, and preserves a clean exit. The tenant-per-row model already
partitions all data, so a later migration to a single cloud or a premium
isolation tier is mechanical, not architectural. We are not locked in: app is
standard Next.js (portable to any Node host) and the DB is standard Postgres
(portable via `pg_dump`/restore).

## Cost (initial, indicative)

- **GitHub** — Free for private repos + Actions minutes at this scale; Team
  (~$4/user/mo) only if we need finer org controls later.
- **Vercel** — Pro is **~$20/user/mo** (Hobby is non-commercial, so not usable
  for a commercial product). Start with one seat.
- **Neon** — Free tier covers early dev; Launch plan **~$19/mo** for a
  production-grade instance with branching and backups.

Indicative starting run-rate: **~$40/mo**, scaling with usage/seats. Region:
pin Postgres + functions to a single region (recommend `us-east` unless the
CEO needs EU residency for early customers).

## What the CEO needs to provide (accounts + budget)

This is the only blocker; everything after is engineer-executable:

1. **Approve the ~$40/mo starting run-rate** (Vercel Pro + Neon Launch).
2. **GitHub org**: name of (or approval to create) a company GitHub org, and a
   repo-scoped credential the engineer can push with — either a fine-grained
   **Personal Access Token** (Contents + Administration: write, scoped to the new
   repo) or a GitHub App / deploy setup. The token is a secret: deliver it out of
   band (not pasted into an issue comment), and it will be stored only in CI/host
   secret stores, never committed.
3. **Vercel + Neon**: approval to create projects under a company account
   (engineer can self-serve project creation once the GitHub org + billing are in
   place; or the CEO connects the GitHub org to Vercel and invites the engineer).

## Consequences

- Once approved, the engineer executes (no further external input): push repo,
  protect `main`, wire CI/host secrets, provision Neon, connect Vercel for
  preview deploys, then proceed to the RLS wrapper + isolation test and Auth.js
  scaffolding (tracked as follow-up issues).
- Vendor concentration on Vercel/Neon is an accepted early-stage trade-off;
  portability is preserved (standard Next.js + standard Postgres).
- If the CEO prefers EU data residency or a single-cloud bill, we choose Option C
  and supersede this ADR; the application code is unaffected.

## Status note

This ADR is **Proposed** pending CEO confirmation of the hosting choice + budget
and delivery of the GitHub org/credentials. It will be marked **Accepted** (with
the confirmed choice) in the same change that wires the remote, or **superseded**
if a different option is chosen.

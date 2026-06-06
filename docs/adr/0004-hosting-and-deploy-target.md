# ADR 0004: Git host, hosting, and deploy target

- Status: Accepted
- Date: 2026-06-06
- Deciders: Founding Engineer (recommendation) + CEO (decision: accounts/budget)

## Context

The monorepo skeleton is committed locally (RAYAAAA-2) but has no Git remote
and no hosting target. We need to choose:

1. **Git host** — where the repo lives, what CI runs against, and the source of
   truth for branch protection and PR review.
2. **Application hosting** — where the Next.js app runs.
3. **PostgreSQL** — a production database that supports the multi-tenancy model
   in [ADR 0003](0003-multi-tenancy-model.md) (PostgreSQL Row-Level Security,
   per-request `app.current_org`).

Constraints that shape the choice:

- Small team (initially one engineer + agents). Operational simplicity matters.
- Stack is **Next.js 15 + Prisma + PostgreSQL 16** ([ADR 0002](0002-initial-tech-stack.md)).
- Sensitive HR/PII data: Postgres must support RLS; we want encryption at rest,
  backups, and a path to a credible compliance posture.
- CI is already specified as **GitHub Actions** in ADR 0002.
- The company already operates on **Hostinger** infrastructure, so consolidating
  there avoids a second vendor relationship and bill.

## Options considered

### Git host
- **GitHub** — CI is already GitHub Actions; largest ecosystem; required branch
  protection + required checks; OIDC for keyless auth later. **Chosen.**
- GitLab / Bitbucket — viable, but would mean re-targeting CI with no upside.

### Application hosting + Postgres
- **Option A — Vercel + Neon (managed Postgres).** Lowest ops burden, per-PR
  previews; adds a second vendor + bill on top of the existing Hostinger account.
- **Option B — Vercel + Supabase.** Similar, with extra unused surface area.
- **Option C — Single host: Hostinger VPS (Docker).** One provider, one bill,
  full control; we own Postgres operation, TLS, and deploy plumbing. The app is
  standard Next.js and the DB is standard Postgres, so RLS (ADR 0003) is intact
  and portability is preserved. **Chosen** (CEO decision: GitHub + Hostinger).

## Decision

1. **Git host: GitHub**, repo in a company-owned GitHub account/org, default
   branch `main` with branch protection (require PR + passing CI; no direct
   pushes to `main`).
2. **Hosting + database: a single Hostinger KVM VPS running Docker** —
   **Caddy** (automatic HTTPS) → **Next.js** (standalone) → **PostgreSQL 16**,
   orchestrated by `docker-compose.prod.yml`. Postgres runs on the internal
   Docker network only (never published) with a persistent volume + nightly
   `pg_dump` backups. RLS policies per ADR 0003 are enforced in-cluster.
3. **CI/CD: GitHub Actions.** CI (lint/typecheck/build) on every PR; on a green
   `main`, a deploy workflow SSHes to the VPS, applies `prisma migrate deploy`,
   and rebuilds the stack.

Implementation lives in `Dockerfile`, `docker-compose.prod.yml`, `Caddyfile`,
`.env.production.example`, `.github/workflows/deploy.yml`, and the runbook in
[`docs/DEPLOY.md`](../DEPLOY.md).

## Cost

- **GitHub** — Free for private repos + Actions at this scale.
- **Hostinger VPS** — a single KVM VPS (existing provider). No net-new SaaS
  subscriptions vs. the Vercel+Neon path (~$40/mo avoided). Scales by resizing
  the VPS; backups to Hostinger/object storage.

## Consequences

- One provider, one bill, simplest mental model; no new vendor onboarding.
- **We own Postgres operation** (backups, upgrades, monitoring) and TLS. This is
  handled via the compose stack + the backup/rollback procedures in DEPLOY.md.
- Single VPS = single point of failure; acceptable for early stage. Because the
  topology is containerized standard Next.js + standard Postgres, lifting to
  managed Postgres or multi-node later requires no application changes; the
  tenant-per-row model already partitions all data.
- Engineer follow-ups now unblocked: push repo to GitHub, protect `main`, wire
  Actions secrets, provision the VPS, first deploy. The tenant Prisma wrapper +
  RLS (RAYAAAA-6) and Auth.js (RAYAAAA-7) are already merged.

## Supersession note

This ADR was Proposed recommending Option A (Vercel + Neon); the CEO chose
Option C (Hostinger) to consolidate on the existing provider. Accepted as such.
A future move to managed Postgres or a different host would be a new ADR
superseding this one.

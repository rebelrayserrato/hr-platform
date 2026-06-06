# HR Platform

HR consultation services and HR SaaS, in one TypeScript monorepo.

> **Status:** Foundation skeleton. The structure, tooling, and architecture
> decisions are in place; product features are built on top of this.

## Stack (at a glance)

TypeScript · Next.js 15 (App Router) · PostgreSQL 16 · Prisma 6 · Zod ·
Auth.js · Turborepo (npm workspaces) · Vitest + Playwright · GitHub Actions.

The full reasoning lives in [`docs/adr/`](docs/adr/) — start with
[ADR 0002: Initial technology stack](docs/adr/0002-initial-tech-stack.md) and
[ADR 0003: Multi-tenancy model](docs/adr/0003-multi-tenancy-model.md).

## Layout

```
apps/
  web/        # Next.js app — product UI + API routes (@hr/web)
packages/
  db/         # Prisma schema + client (@hr/db)
  config/     # shared config (reserved)
docs/adr/     # architecture decision records
```

## Prerequisites

- Node.js 22+ (`.nvmrc` pins 22) and npm 11+
- Docker (for the local PostgreSQL via `docker compose`)

## Getting started

```bash
# 1. Install dependencies (installs all workspaces)
npm install

# 2. Configure environment
cp .env.example .env        # then edit as needed (AUTH_SECRET, etc.)

# 3. Start PostgreSQL
docker compose up -d

# 4. Generate the Prisma client and apply migrations
npm run db:generate
npm run db:migrate

# 5. Run the app
npm run dev                 # web app at http://localhost:3000
```

Health check: `GET http://localhost:3000/api/health` → `{ "status": "ok" }`.

## Employee Onboarding Tracker (RAYAAAA-4)

An admin product slice at **`/dashboard/onboarding`** (sign in as an admin; the
seed prints credentials). Each employee on the roster gets a 6-item onboarding
checklist (seeded on first view); toggling tasks updates a live progress %, and
the employee's onboarding state flips to **Active** at 100% (and back if a task
re-opens).

Design note: onboarding is **additive** to the canonical roster
([ADR 0003](docs/adr/0003-multi-tenancy-model.md), RAYAAAA-13). It adds an
`onboarding_tasks` table (tenant-scoped, with RLS) but **no field on
`Employee`** — "onboarding complete" is *derived* from checklist progress
([`apps/web/src/lib/onboarding.ts`](apps/web/src/lib/onboarding.ts)), so it stays
orthogonal to `employmentStatus` (ACTIVE/TERMINATED) and respects the
PII-minimization gate on the employee record.

## Common scripts (run from the repo root)

| Command              | What it does                                  |
| -------------------- | --------------------------------------------- |
| `npm run dev`        | Run all apps in dev mode (Turborepo)          |
| `npm run build`      | Build all workspaces                          |
| `npm run lint`       | Lint all workspaces                           |
| `npm run typecheck`  | Type-check all workspaces                     |
| `npm run test`       | Run tests                                     |
| `npm run db:migrate` | Apply Prisma migrations (dev)                 |
| `npm run format`     | Format with Prettier                          |

## Security & data handling

- **Never commit secrets or customer/HR data.** `.env` is gitignored; only
  `.env.example` (placeholders) is tracked.
- Tenant isolation is enforced in two layers (app + PostgreSQL RLS) — see
  [ADR 0003](docs/adr/0003-multi-tenancy-model.md).

## Contributing

- Significant technical decisions get an ADR in `docs/adr/` — see
  [ADR 0001](docs/adr/0001-record-architecture-decisions.md).
- See [`CLAUDE.md`](CLAUDE.md) for conventions used by human and agent
  contributors.

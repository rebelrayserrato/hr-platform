# ADR 0002: Initial technology stack

- Status: Accepted
- Date: 2026-06-02
- Deciders: Founding Engineer

## Context

We need to ship an HR SaaS product and internal consultation tooling quickly,
with a small (initially one-person) engineering team augmented by agents. The
domain handles **sensitive HR/PII data** for multiple client organizations, so
correctness, type safety, data isolation, and a credible path to enterprise
requirements (SSO/SAML, audit, compliance) matter from day one. We also expect
to grow the codebase across several apps and shared packages, plus agent code.

Selection criteria, in priority order:

1. Fast time-to-first-feature with a single, well-understood toolchain.
2. End-to-end type safety to reduce defects on sensitive data flows.
3. Mature ecosystem and large hiring/agent talent pool.
4. Clear path to multi-tenancy, RBAC, and enterprise auth.
5. Avoid premature infrastructure complexity (no microservices yet).

## Decision

Adopt a **TypeScript-everywhere monorepo**:

| Concern            | Choice                                   | Why (short) |
| ------------------ | ---------------------------------------- | ----------- |
| Language           | TypeScript (strict)                      | One language client+server; static safety on PII flows |
| Monorepo / tasks   | npm workspaces + Turborepo               | No extra package manager; cached task graph as we add apps/packages |
| Web + API          | Next.js 15 (App Router, React 19)        | SSR dashboards + colocated API routes; fast to ship; huge ecosystem |
| Database           | PostgreSQL 16                            | Relational integrity for HR records; Row-Level Security for tenant isolation |
| ORM / migrations   | Prisma 6                                 | Type-safe queries + first-class migrations and DX |
| Validation         | Zod                                      | One schema shared by client and server; runtime + static types |
| Auth               | Auth.js (NextAuth) now                   | Quick to integrate; deferred upgrade path to WorkOS/Clerk for SSO/SAML |
| Styling / UI       | Tailwind CSS + shadcn/ui (when UI starts) | Accessible, ownable components; no heavyweight design-system lock-in |
| Testing            | Vitest (unit) + Playwright (e2e)         | Fast unit runner aligned with Vite/TS; reliable browser e2e |
| Local infra        | Docker Compose (Postgres)                | Reproducible local DB without bespoke setup |
| CI                 | GitHub Actions                           | Default, low-friction; lint + typecheck + build on PRs |

Repository layout:

```
apps/
  web/        # Next.js app (product UI + API)
packages/
  db/         # Prisma schema + generated client (@hr/db)
  config/     # shared config (reserved)
docs/adr/     # architecture decision records
```

## Consequences

- A single `npm install` + `npm run dev` brings up the stack; one mental model.
- Strict TypeScript and shared Zod schemas reduce a class of data-handling bugs.
- Next.js colocates UI and API; if a service needs to split out later, the
  monorepo and shared `@hr/db` package make extraction straightforward.
- **Deferred decisions** (own ADRs when picked up):
  - Hosting/deploy target (e.g. Vercel + managed Postgres like Neon/Supabase,
    vs. a single cloud such as AWS/Fly) — see future ADR-0004.
  - Enterprise auth provider migration (Auth.js → WorkOS/Clerk) once SSO/SAML
    is a sales requirement.
  - Background jobs/queue and email provider.
- Risk: Next.js App Router and React 19 evolve quickly; we pin versions and
  upgrade deliberately.
- Multi-tenancy and data isolation are significant enough to warrant their own
  record — see [ADR 0003](0003-multi-tenancy-model.md).

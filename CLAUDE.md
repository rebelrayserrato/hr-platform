# CLAUDE.md — conventions for this repo

Guidance for human and agent contributors working in the HR Platform monorepo.

## Architecture

- TypeScript-everywhere monorepo (npm workspaces + Turborepo). See
  [`docs/adr/0002-initial-tech-stack.md`](docs/adr/0002-initial-tech-stack.md).
- Apps live in `apps/*`, shared libraries in `packages/*`.
- Database access is centralized in `@hr/db` (`packages/db`). Do not instantiate
  `PrismaClient` elsewhere; import `prisma` from `@hr/db`.

## Decisions

- Record significant technical decisions as an ADR in `docs/adr/`
  (`NNNN-title.md`). ADRs are immutable once Accepted; supersede with a new one.

## Conventions

- Strict TypeScript. Prefer `zod` schemas for any external/untrusted input and
  share them across client and server.
- Validate all API inputs; never trust client data, especially for HR/PII.
- Keep functions and modules small; match the style of surrounding code.

## Multi-tenancy (critical)

- Every tenant-scoped table MUST carry `organizationId` and ship a PostgreSQL
  RLS policy in the same migration. See
  [`docs/adr/0003-multi-tenancy-model.md`](docs/adr/0003-multi-tenancy-model.md).
- Tenant-scoped reads/writes go through the tenant-scoped DB wrapper, never the
  raw client.

## Security

- Never commit secrets or customer/HR data. Only `.env.example` is tracked.
- Auth, permissions, and secret-handling changes get explicit review.

## Before opening a PR

```bash
npm run lint && npm run typecheck && npm run build
```

CI (GitHub Actions) runs lint + typecheck + build on every PR.

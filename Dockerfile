# Production image for the HR platform web app (apps/web).
# Multi-stage: install -> build (Next.js standalone) -> minimal runtime.
# Built and run on the Hostinger VPS via docker-compose.prod.yml (ADR-0004).

# --- base -------------------------------------------------------------------
FROM node:22-alpine AS base
# libc compat for Prisma's engine binaries on Alpine.
RUN apk add --no-cache libc6-compat
WORKDIR /app

# --- deps: install workspace dependencies (cached on lockfile) ---------------
FROM base AS deps
COPY package.json package-lock.json ./
COPY apps/web/package.json apps/web/package.json
COPY packages/db/package.json packages/db/package.json
COPY packages/config/package.json packages/config/package.json
RUN npm ci

# --- builder: generate Prisma client + build the Next.js standalone bundle ---
FROM base AS builder
ENV NEXT_TELEMETRY_DISABLED=1
# Mount path behind the reverse proxy (RAYAAAA-346). Next.js bakes `basePath`
# and `NEXT_PUBLIC_BASE_PATH` into the build, so this MUST be set at build time,
# not just at runtime. Empty by default => app serves at `/` (local/standalone).
ARG BASE_PATH=""
ENV BASE_PATH=$BASE_PATH
COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN npm run db:generate
RUN npm run -w @hr/web build

# --- runner: lean runtime, serves the standalone server ---------------------
FROM base AS runner
ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
ENV PORT=3000
ENV HOSTNAME=0.0.0.0
RUN addgroup --system --gid 1001 nodejs \
  && adduser --system --uid 1001 nextjs

# Next.js standalone output preserves the monorepo layout. The traced
# node_modules (incl. @prisma/client + engine) are bundled under standalone/.
COPY --from=builder --chown=nextjs:nodejs /app/apps/web/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/apps/web/.next/static ./apps/web/.next/static
COPY --from=builder --chown=nextjs:nodejs /app/apps/web/public ./apps/web/public

USER nextjs
EXPOSE 3000
# Entry produced by `output: "standalone"` (see apps/web/next.config.ts).
CMD ["node", "apps/web/server.js"]

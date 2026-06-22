# Deployment — Hostinger VPS

Per [ADR-0004](adr/0004-hosting-and-deploy-target.md). The app runs as Docker
containers on a single Hostinger KVM VPS: **Caddy** (automatic HTTPS) → **Next.js**
app → **PostgreSQL 16**. CI/CD is GitHub Actions.

```
Internet ──443──> Caddy ──> app:3000 (Next.js standalone) ──> db:5432 (Postgres + RLS)
```

## What lives where

- App + DB topology: [`docker-compose.prod.yml`](../docker-compose.prod.yml)
- Runtime image: [`Dockerfile`](../Dockerfile) (Next.js `output: "standalone"`)
- TLS / reverse proxy: [`Caddyfile`](../Caddyfile)
- Server config template: [`.env.production.example`](../.env.production.example)
- Deploy automation: [`.github/workflows/deploy.yml`](../.github/workflows/deploy.yml)

## One-time VPS setup

> **Fast path (scripted bootstrap):** once you have SSH access to the VPS, the
> very first go-live is a single command — no GitHub remote required yet:
>
> ```bash
> VPS_HOST=<ip> VPS_USER=deploy VPS_SSH_KEY=~/.ssh/hr_deploy \
> APP_DOMAIN=app.example.com scripts/first-deploy.sh
> ```
>
> [`scripts/first-deploy.sh`](../scripts/first-deploy.sh) rsyncs the working
> tree to the server, installs Docker + the compose plugin, restricts the
> firewall to 80/443, generates a server-side `.env` (secrets created on the
> box, never committed), then runs migrations and starts the stack. It is
> idempotent. The manual steps below document the same flow for reference and
> for ongoing operation.

1. Provision a Hostinger KVM VPS (Ubuntu 22.04+). Point your DNS `A` record for
   `APP_DOMAIN` at the VPS IP.
2. Install Docker Engine + the compose plugin.
3. Open firewall ports **80** and **443** only (Postgres stays on the internal
   Docker network and is never published).
4. Create a deploy user with an SSH key and clone the repo:
   ```bash
   sudo mkdir -p /opt/hr-platform && sudo chown "$USER" /opt/hr-platform
   git clone <repo-url> /opt/hr-platform
   cd /opt/hr-platform
   cp .env.production.example .env   # then edit: domain, DB password, AUTH_SECRET
   ```
   Generate `AUTH_SECRET` with `openssl rand -base64 32`. Keep `.env` readable
   only by the deploy user (`chmod 600 .env`).
5. First boot:
   ```bash
   docker compose -f docker-compose.prod.yml --profile tools run --rm migrate
   docker compose -f docker-compose.prod.yml up -d --build
   ```
   Caddy obtains a Let's Encrypt cert automatically once DNS resolves.

## Shared-Traefik host (current production target)

The live VPS (`srv1723886.hstgr.cloud`, the box that also runs the Paperclip
control plane) **already runs a host-network Traefik** that owns `:80`/`:443`
with a Let's Encrypt HTTP-challenge resolver. The bundled Caddy service cannot
bind those ports there, so on this host we route through the existing Traefik
and drop Caddy, via [`docker-compose.traefik.yml`](../docker-compose.traefik.yml):

```
Internet ──443──> Traefik (host) ──> app:3000 (Next.js) ──> db:5432 (Postgres + RLS)
```

Bring-up on this host (Caddy omitted, Traefik labels applied):

```bash
docker compose -f docker-compose.prod.yml --profile tools run --rm migrate
docker compose -f docker-compose.prod.yml -f docker-compose.traefik.yml up -d db app
```

`APP_DOMAIN` / `AUTH_URL` in `.env` must match the `Host()` rule in the override
(currently `hr.srv1723886.hstgr.cloud`; `*.srv1723886.hstgr.cloud` is wildcard
DNS to the box, so Traefik issues the cert with no extra DNS setup). To cut over
to a custom production domain later: add an `A`/`AAAA` record to this VPS IP,
update the `Host()` rule and `.env` (`APP_DOMAIN`, `AUTH_URL`), then re-run the
bring-up command. The base [`docker-compose.prod.yml`](../docker-compose.prod.yml)
(Caddy) remains valid for a standalone VPS with no pre-existing proxy.

> Note: `first-deploy.sh` uses `rsync`; if the local machine lacks it, sync the
> working tree with `tar -cz … | ssh … 'tar -xz -C /opt/hr-platform'` instead
> (both ends only need `tar`).

## GitHub repo configuration

Set these **Actions secrets** (Settings → Secrets and variables → Actions):

| Secret | Purpose |
| --- | --- |
| `VPS_HOST` | VPS IP or hostname |
| `VPS_USER` | deploy SSH user |
| `VPS_SSH_KEY` | private key for that user (PEM) |
| `VPS_PORT` | SSH port (e.g. `22`) |
| `VPS_APP_DIR` | repo path on the server (e.g. `/opt/hr-platform`) |

Branch protection on `main`: require a PR and a passing **CI** check; no direct
pushes.

## Deploy flow (automatic)

1. Merge to `main`.
2. **CI** runs lint + typecheck + build.
3. On CI success, **Deploy** SSHes to the VPS, `git reset --hard origin/main`,
   runs `prisma migrate deploy`, then `docker compose ... up -d --build`.

Migrations run before the new app image goes live; the one-off `migrate` service
uses the build stage that still carries the Prisma CLI + schema.

## Manual operations

```bash
cd /opt/hr-platform
# Tail logs
docker compose -f docker-compose.prod.yml logs -f app
# Apply migrations only
docker compose -f docker-compose.prod.yml --profile tools run --rm migrate
# Rebuild + restart
docker compose -f docker-compose.prod.yml up -d --build
```

## Backups

Schedule a nightly logical backup (cron on the VPS):

```bash
docker compose -f docker-compose.prod.yml exec -T db \
  pg_dump -U "$POSTGRES_USER" "$POSTGRES_DB" | gzip > "backup-$(date +%F).sql.gz"
```

Ship backups off-box (e.g. Hostinger object storage / external bucket). Test
restores periodically. The `pgdata` Docker volume persists across deploys.

## Rollback

```bash
cd /opt/hr-platform
git reset --hard <previous-good-sha>
docker compose -f docker-compose.prod.yml up -d --build
```

Roll back DB migrations only with a deliberate down migration or a restore from
backup — never by editing applied migration files.

## Notes & trade-offs

- Single VPS = single point of failure. Acceptable for early stage; the
  containerized topology lifts to managed Postgres or multi-node later without
  app changes (standard Next.js + standard Postgres). See ADR-0004 consequences.
- We now own Postgres operation (backups, upgrades) and TLS — handled above.

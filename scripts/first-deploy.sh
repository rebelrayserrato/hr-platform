#!/usr/bin/env bash
#
# first-deploy.sh — bring the HR Platform live on the Hostinger VPS (ADR-0004).
#
# This is the ONE-TIME bootstrap that the automated GitHub Actions pipeline
# (.github/workflows/deploy.yml) replaces for every subsequent deploy. It is
# intentionally decoupled from GitHub: it only needs SSH access to the VPS, so
# the very first go-live does not depend on the repo being pushed to a remote
# yet. It rsyncs the current working tree to the server, provisions Docker,
# writes a server-side .env (secrets generated on the box, never committed),
# then runs migrations and starts the stack.
#
# Idempotent: safe to re-run. Existing .env values on the server are preserved.
#
# Required environment (delivered via the agent secret config / CI, NOT commits):
#   VPS_HOST      VPS IP or hostname           (e.g. 2.25.160.124)
#   VPS_USER      deploy SSH user              (e.g. deploy)
#   VPS_SSH_KEY   path to the private key file (PEM/OpenSSH)
#   APP_DOMAIN    public domain for Caddy TLS  (e.g. app.rayserrsolutions.com)
# Optional:
#   VPS_PORT      SSH port                     (default: 22)
#   VPS_APP_DIR   repo path on the server      (default: /opt/hr-platform)
#
# Usage:
#   VPS_HOST=2.25.160.124 VPS_USER=deploy VPS_SSH_KEY=~/.ssh/hr_deploy \
#   APP_DOMAIN=app.rayserrsolutions.com scripts/first-deploy.sh

set -euo pipefail

VPS_PORT="${VPS_PORT:-22}"
VPS_APP_DIR="${VPS_APP_DIR:-/opt/hr-platform}"

die() { echo "error: $*" >&2; exit 1; }
for v in VPS_HOST VPS_USER VPS_SSH_KEY APP_DOMAIN; do
  [ -n "${!v:-}" ] || die "$v is required (see header)"
done
[ -f "$VPS_SSH_KEY" ] || die "VPS_SSH_KEY file not found: $VPS_SSH_KEY"

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
SSH_OPTS=(-i "$VPS_SSH_KEY" -p "$VPS_PORT" -o StrictHostKeyChecking=accept-new)
REMOTE="$VPS_USER@$VPS_HOST"

echo "==> Target: $REMOTE:$VPS_APP_DIR  (domain: $APP_DOMAIN)"

# 1. Provision: Docker engine + compose plugin, firewall (80/443 only), app dir.
echo "==> Provisioning host (Docker + firewall + app dir)"
ssh "${SSH_OPTS[@]}" "$REMOTE" APP_DIR="$VPS_APP_DIR" 'bash -seuo pipefail' <<'REMOTE_PROVISION'
if ! command -v docker >/dev/null 2>&1; then
  echo "  installing Docker engine..."
  curl -fsSL https://get.docker.com | sudo sh
fi
if ! docker compose version >/dev/null 2>&1; then
  echo "  installing docker compose plugin..."
  sudo apt-get update -y && sudo apt-get install -y docker-compose-plugin
fi
# Let the deploy user run docker without sudo (effective next login; we use sudo
# below regardless so this is just a convenience).
sudo usermod -aG docker "$USER" || true
# Firewall: allow SSH + HTTP(S) only; Postgres stays on the internal network.
if command -v ufw >/dev/null 2>&1; then
  sudo ufw allow OpenSSH      || true
  sudo ufw allow 80/tcp       || true
  sudo ufw allow 443/tcp      || true
  sudo ufw --force enable     || true
fi
sudo mkdir -p "$APP_DIR"
sudo chown "$USER":"$USER" "$APP_DIR"
echo "  provisioning done"
REMOTE_PROVISION

# 2. Sync the working tree to the server (no GitHub dependency for first deploy).
echo "==> Syncing repo to $REMOTE:$VPS_APP_DIR"
rsync -az --delete \
  --exclude '.git' --exclude 'node_modules' --exclude '.next' \
  --exclude '.turbo' --exclude '.env' --exclude '*.local' \
  -e "ssh ${SSH_OPTS[*]}" \
  "$REPO_ROOT/" "$REMOTE:$VPS_APP_DIR/"

# 3. Create the server-side .env once. Secrets are generated ON the box and kept
#    out of the repo and out of this transcript. Re-runs preserve the existing
#    file so the DB password / AUTH_SECRET stay stable across deploys.
echo "==> Ensuring server-side .env"
ssh "${SSH_OPTS[@]}" "$REMOTE" APP_DIR="$VPS_APP_DIR" APP_DOMAIN="$APP_DOMAIN" 'bash -seuo pipefail' <<'REMOTE_ENV'
cd "$APP_DIR"
if [ -f .env ]; then
  echo "  .env already present — leaving it untouched"
else
  echo "  generating .env with fresh secrets"
  PGPASS="$(openssl rand -base64 24 | tr -d '/+=' | head -c 32)"
  SECRET="$(openssl rand -base64 32)"
  umask 077
  cat > .env <<EOF
APP_DOMAIN="$APP_DOMAIN"
POSTGRES_USER="hr"
POSTGRES_PASSWORD="$PGPASS"
POSTGRES_DB="hr_platform"
DATABASE_URL="postgresql://hr:$PGPASS@db:5432/hr_platform?schema=public"
AUTH_SECRET="$SECRET"
AUTH_URL="https://$APP_DOMAIN"
NODE_ENV="production"
EOF
  chmod 600 .env
fi
REMOTE_ENV

# 4. Apply migrations (one-off), then build + start the stack.
echo "==> Migrating + starting the stack"
ssh "${SSH_OPTS[@]}" "$REMOTE" APP_DIR="$VPS_APP_DIR" 'bash -seuo pipefail' <<'REMOTE_UP'
cd "$APP_DIR"
docker compose -f docker-compose.prod.yml --profile tools run --rm migrate
docker compose -f docker-compose.prod.yml up -d --build
docker image prune -f
docker compose -f docker-compose.prod.yml ps
REMOTE_UP

echo "==> First deploy complete."
echo "    Caddy will obtain a Let's Encrypt cert for $APP_DOMAIN once its DNS"
echo "    A record points at $VPS_HOST. Verify: https://$APP_DOMAIN"

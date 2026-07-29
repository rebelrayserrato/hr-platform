#!/usr/bin/env bash
# Pull-based production deploy for hr-platform (RAYAAAA-345).
#
# Why pull-based: the VPS CAN reach GitHub, but GitHub-hosted runners cannot
# reach the VPS (the box is IPv6-primary and runners time out with
# `dial tcp i/o timeout`), so the push-SSH Deploy workflow is unreliable. This
# script inverts the flow: a systemd timer on the box runs it, it fetches
# origin/main, and ONLY IF the tip changed does it apply migrations + rebuild
# the app. See docs/DEPLOY.md.
#
# Properties:
#   - Idempotent      : a run with no new commit is a cheap no-op (no rebuild).
#   - Concurrency-safe : flock guarantees at most one deploy at a time.
#   - Scoped          : only touches the hr-platform compose project (db, app,
#                       migrate) — never the co-hosted traefik/rayserr-*/paperclip
#                       stacks.
#   - No secrets       : fetch uses the SSH deploy identity already on the box;
#                       prod config stays in the untracked ./.env. Nothing here
#                       embeds a credential.
#
# The RUNNING copy of this script is installed at /usr/local/bin/hr-platform-deploy
# (outside the git work tree) by deploy/install-pull-deploy.sh, so that the
# `git reset --hard` below can never rewrite the script while it executes.
set -uo pipefail

APP_DIR="${HR_PLATFORM_DIR:-/opt/hr-platform}"
BRANCH="${HR_PLATFORM_BRANCH:-main}"
LOG="${HR_PLATFORM_DEPLOY_LOG:-$APP_DIR/deploy.log}"
LOCK="${HR_PLATFORM_DEPLOY_LOCK:-/var/lock/hr-platform-deploy.lock}"
COMPOSE_FILES=(-f docker-compose.prod.yml -f docker-compose.traefik.yml)
FORCE=0
[ "${1:-}" = "--force" ] && FORCE=1

log() { echo "[$(date -u +%Y-%m-%dT%H:%M:%SZ)] $*"; }

# --- concurrency guard: never run two deploys at once -----------------------
exec 9>"$LOCK" || { echo "cannot open lock file $LOCK" >&2; exit 1; }
if ! flock -n 9; then
  echo "[$(date -u +%Y-%m-%dT%H:%M:%SZ)] another deploy holds the lock; skipping this run" >&2
  exit 0
fi

cd "$APP_DIR" || { echo "APP_DIR $APP_DIR missing" >&2; exit 1; }

# --- log rotation: keep deploy.log bounded (5 MiB, one generation) ----------
if [ -f "$LOG" ] && [ "$(stat -c%s "$LOG" 2>/dev/null || echo 0)" -gt 5242880 ]; then
  mv -f "$LOG" "$LOG.1"
fi
# Tee everything below to the persistent log AND stdout (captured by journald).
exec > >(tee -a "$LOG") 2>&1

log "=== pull-deploy start (branch=$BRANCH force=$FORCE) ==="

# --- fetch + change detection ------------------------------------------------
if ! git fetch --prune origin "$BRANCH"; then
  log "ERROR: git fetch failed; aborting with no changes applied"
  exit 1
fi
LOCAL="$(git rev-parse HEAD 2>/dev/null || echo none)"
REMOTE="$(git rev-parse "origin/$BRANCH" 2>/dev/null || echo none)"
log "local=$LOCAL remote=$REMOTE"

if [ "$LOCAL" = "$REMOTE" ] && [ "$FORCE" -ne 1 ]; then
  log "already at origin/$BRANCH ($REMOTE); nothing to deploy"
  log "=== pull-deploy done (no-op) ==="
  exit 0
fi

# --- guard prod secrets before tearing anything down ------------------------
if [ ! -f .env ]; then
  log "ERROR: prod .env missing in $APP_DIR; refusing to deploy half-configured"
  exit 1
fi

log "updating work tree $LOCAL -> $REMOTE"
git reset --hard "origin/$BRANCH"

log "=== migrate (prisma migrate deploy) ==="
docker compose "${COMPOSE_FILES[@]}" --profile tools run --rm migrate
MIG=$?
if [ "$MIG" -ne 0 ]; then
  log "ABORT: migrate failed (exit=$MIG); app NOT restarted, still serving previous image"
  exit "$MIG"
fi

log "=== up -d --build db app ==="
docker compose "${COMPOSE_FILES[@]}" up -d --build db app
UP=$?
if [ "$UP" -ne 0 ]; then
  log "ABORT: up failed (exit=$UP)"
  exit "$UP"
fi

docker image prune -f >/dev/null 2>&1 || true
log "deployed $REMOTE"
docker compose "${COMPOSE_FILES[@]}" ps
log "=== pull-deploy done (updated to $REMOTE) ==="

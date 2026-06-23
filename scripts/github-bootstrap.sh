#!/usr/bin/env bash
#
# github-bootstrap.sh — one-time wiring of the HR Platform repo to GitHub so the
# automated CI/CD pipeline (.github/workflows/ci.yml + deploy.yml) takes over.
#
# This is the RAYAAAA-56 follow-up to the GitHub-free first deploy
# (scripts/first-deploy.sh, RAYAAAA-55). It:
#   1. Creates a private repo under $GH_OWNER (if it doesn't exist yet).
#   2. Pushes the local trunk and feature branches.
#   3. Protects `main` (require PR + passing CI, no direct pushes).
#   4. Adds the Actions secrets deploy.yml needs to SSH-deploy to the VPS.
#
# Trunk naming: the local trunk branch is `master`, but ci.yml / deploy.yml /
# branch protection all key off `main`. So we push local `master` -> remote
# `main` to make `main` the canonical trunk. Feature branches push as-is.
#
# Idempotent: safe to re-run. Existing repo/secrets/protection are updated in
# place, not duplicated.
#
# Required environment (delivered via the agent secret config / CI, NOT commits):
#   GH_OWNER      GitHub org or user that will host the repo
#   GH_PUSH_TOKEN fine-grained PAT with Contents + Administration: write
#   VPS_HOST      VPS IP or hostname  (alias accepted: VPS_IP)
#   VPS_USER      deploy SSH user
#   VPS_SSH_KEY   private key — a file path OR inline PEM/OpenSSH material
# Optional (sensible defaults applied):
#   VPS_PORT      SSH port                        (default: 22)
#   VPS_APP_DIR   repo path on the server         (default: /opt/hr-platform)
#   GH_REPO       repo name under the owner       (default: hr-platform)
#   APP_DOMAIN    public domain (alias: TRAEFIK_HOST) — informational only here
#
# Usage:
#   GH_OWNER=acme GH_PUSH_TOKEN=github_pat_xxx \
#   VPS_HOST=2.25.160.124 VPS_USER=deploy VPS_SSH_KEY=~/.ssh/hr_deploy \
#   VPS_PORT=22 VPS_APP_DIR=/opt/hr-platform \
#   scripts/github-bootstrap.sh

set -euo pipefail

GH_REPO="${GH_REPO:-hr-platform}"
LOCAL_TRUNK="master"   # pushed to remote `main`
REMOTE_TRUNK="main"

die() { echo "error: $*" >&2; exit 1; }

# Accept the secret names the deploy config actually uses. VPS_HOST and
# APP_DOMAIN are the canonical names; VPS_IP / TRAEFIK_HOST are accepted aliases
# (that's how the RAYAAAA-55 deploy secrets are loaded).
VPS_HOST="${VPS_HOST:-${VPS_IP:-}}"
APP_DOMAIN="${APP_DOMAIN:-${TRAEFIK_HOST:-}}"
# Sensible defaults so the CEO only has to supply the genuinely-secret values.
VPS_PORT="${VPS_PORT:-22}"
VPS_APP_DIR="${VPS_APP_DIR:-/opt/hr-platform}"

for v in GH_OWNER GH_PUSH_TOKEN VPS_HOST VPS_USER VPS_SSH_KEY; do
  [ -n "${!v:-}" ] || die "$v is required (see header)"
done

# VPS_SSH_KEY may be a path to a key file OR the inline PEM/OpenSSH material
# (env-delivered secrets are inline). Normalise to a 0600 temp file either way.
if [ -f "$VPS_SSH_KEY" ]; then
  SSH_KEY_FILE="$VPS_SSH_KEY"
else
  case "$VPS_SSH_KEY" in
    *"BEGIN "*"PRIVATE KEY"*)
      SSH_KEY_FILE="$(mktemp)"; chmod 600 "$SSH_KEY_FILE"
      printf '%s\n' "$VPS_SSH_KEY" > "$SSH_KEY_FILE"
      trap 'rm -f "$SSH_KEY_FILE"' EXIT ;;
    *) die "VPS_SSH_KEY is neither a readable file nor inline PEM key material" ;;
  esac
fi

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$REPO_ROOT"
git rev-parse --verify "$LOCAL_TRUNK" >/dev/null 2>&1 \
  || die "local trunk '$LOCAL_TRUNK' not found"

SLUG="$GH_OWNER/$GH_REPO"
# gh and git read the token from the environment; we never write it to disk.
export GH_TOKEN="$GH_PUSH_TOKEN"

# --- 0. Ensure the GitHub CLI is available -----------------------------------
if ! command -v gh >/dev/null 2>&1; then
  echo "==> Installing GitHub CLI (gh)"
  if command -v apt-get >/dev/null 2>&1; then
    sudo mkdir -p -m 755 /etc/apt/keyrings
    curl -fsSL https://cli.github.com/packages/githubcli-archive-keyring.gpg \
      | sudo tee /etc/apt/keyrings/githubcli-archive-keyring.gpg >/dev/null
    sudo chmod go+r /etc/apt/keyrings/githubcli-archive-keyring.gpg
    echo "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/githubcli-archive-keyring.gpg] https://cli.github.com/packages stable main" \
      | sudo tee /etc/apt/sources.list.d/github-cli.list >/dev/null
    sudo apt-get update -y && sudo apt-get install -y gh
  else
    die "gh not found and apt-get unavailable; install gh manually"
  fi
fi
gh auth status >/dev/null 2>&1 || die "gh could not authenticate with GH_PUSH_TOKEN"

# --- 1. Create the repo (idempotent) -----------------------------------------
if gh repo view "$SLUG" >/dev/null 2>&1; then
  echo "==> Repo $SLUG already exists — reusing"
else
  echo "==> Creating private repo $SLUG"
  gh repo create "$SLUG" --private \
    --description "HR Platform — consultation tooling + HR SaaS" \
    --disable-wiki
fi

# --- 2. Push trunk + feature branches ----------------------------------------
# Push over an ephemeral tokenized URL so the PAT never lands in .git/config.
PUSH_URL="https://x-access-token:${GH_PUSH_TOKEN}@github.com/${SLUG}.git"
CLEAN_URL="https://github.com/${SLUG}.git"
if git remote get-url origin >/dev/null 2>&1; then
  git remote set-url origin "$CLEAN_URL"
else
  git remote add origin "$CLEAN_URL"
fi

echo "==> Pushing $LOCAL_TRUNK -> origin/$REMOTE_TRUNK"
git push "$PUSH_URL" "refs/heads/${LOCAL_TRUNK}:refs/heads/${REMOTE_TRUNK}"

# Push every other local branch under its own name (skip the trunk we just did).
for br in $(git for-each-ref --format='%(refname:short)' refs/heads/); do
  [ "$br" = "$LOCAL_TRUNK" ] && continue
  echo "==> Pushing branch $br"
  git push "$PUSH_URL" "refs/heads/${br}:refs/heads/${br}"
done

# Make `main` the default branch on GitHub and align local tracking.
gh repo edit "$SLUG" --default-branch "$REMOTE_TRUNK" || true
git fetch origin >/dev/null 2>&1 || true
git branch --set-upstream-to="origin/${REMOTE_TRUNK}" "$LOCAL_TRUNK" 2>/dev/null || true

# --- 3. Protect main: require PR + passing CI, no direct pushes ---------------
# Required status check context = the CI workflow's job id ("build" in ci.yml).
echo "==> Protecting $REMOTE_TRUNK"
gh api -X PUT "repos/${SLUG}/branches/${REMOTE_TRUNK}/protection" \
  --input - <<'JSON'
{
  "required_status_checks": {
    "strict": true,
    "contexts": ["build"]
  },
  "enforce_admins": true,
  "required_pull_request_reviews": {
    "required_approving_review_count": 1,
    "dismiss_stale_reviews": true
  },
  "restrictions": null,
  "allow_force_pushes": false,
  "allow_deletions": false,
  "required_linear_history": true
}
JSON

# --- 4. Actions secrets for deploy.yml ---------------------------------------
echo "==> Setting Actions secrets"
gh secret set VPS_HOST    -R "$SLUG" --body "$VPS_HOST"
gh secret set VPS_USER    -R "$SLUG" --body "$VPS_USER"
gh secret set VPS_PORT    -R "$SLUG" --body "$VPS_PORT"
gh secret set VPS_APP_DIR -R "$SLUG" --body "$VPS_APP_DIR"
gh secret set VPS_SSH_KEY -R "$SLUG" < "$SSH_KEY_FILE"

echo "==> GitHub bootstrap complete for $SLUG"
echo "    Trunk: origin/$REMOTE_TRUNK (protected). CI runs on push/PR;"
echo "    deploy.yml SSH-deploys to $VPS_USER@$VPS_HOST:$VPS_APP_DIR after green CI."
echo
echo "    Round-trip check (RAYAAAA-56 step 4): open a trivial PR, merge it, then"
echo "    confirm CI -> Deploy both go green in the repo's Actions tab."

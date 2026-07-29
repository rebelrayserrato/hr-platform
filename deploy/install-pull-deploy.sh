#!/usr/bin/env bash
# Install / refresh the hr-platform pull-based deploy timer on the VPS (RAYAAAA-345).
#
# Idempotent — safe to re-run on every deploy (the timer itself can call it to
# pick up unit changes, though it currently does not, to avoid self-modification
# surprises). Run as root on the box from the repo checkout:
#
#   sudo /opt/hr-platform/deploy/install-pull-deploy.sh
#
# Installs the stable script copy to /usr/local/bin (outside the git work tree),
# the systemd unit + timer, then enables and starts the timer.
set -euo pipefail

SRC="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

install -m 0755 "$SRC/pull-deploy.sh"                       /usr/local/bin/hr-platform-deploy
install -m 0644 "$SRC/systemd/hr-platform-deploy.service"   /etc/systemd/system/hr-platform-deploy.service
install -m 0644 "$SRC/systemd/hr-platform-deploy.timer"     /etc/systemd/system/hr-platform-deploy.timer

systemctl daemon-reload
systemctl enable --now hr-platform-deploy.timer

echo "installed hr-platform pull-based deploy timer."
systemctl list-timers hr-platform-deploy.timer --no-pager || true

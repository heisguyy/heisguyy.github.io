#!/bin/sh
# Runs one copy of Remark42 on the disk at a time. During a deploy Brimble briefly runs the old and
# new copies together, and Remark42's database can only be open in one of them.
# From https://paper.brimble.io/projects/persistent-disk, with the data folder changed and Caddy added.
set -eu

DATA_DIR="${DATA_DIR:-/srv/var}"
export PORT="${PORT:-8080}"
export REMARK_PORT=18080 REMARK_ADDRESS=127.0.0.1
ME="$(hostname)-$$-$(date +%s)"
OWNER="$DATA_DIR/.disk-owner"
ALIVE="$DATA_DIR/.disk-alive"
STALE_AFTER=15

owns_disk() { [ "$(cat "$OWNER" 2>/dev/null)" = "$ME" ]; }
heartbeat_age() { echo $(($(date +%s) - $(cat "$ALIVE" 2>/dev/null || echo 0))); }
idle() {
  trap 'exit 0' TERM INT
  while :; do
    sleep 5 &
    wait $!
  done
}

# Claim the disk. The copy that is running sees this and shuts its app down.
echo "$ME" >"$OWNER"

# Wait until that copy has let go. It removes its heartbeat once its app has exited.
# A heartbeat older than STALE_AFTER seconds belongs to a copy that died.
while [ -f "$ALIVE" ] && [ "$(heartbeat_age)" -lt "$STALE_AFTER" ]; do
  sleep 1
done

# A newer copy claimed the disk while this one waited: let it have it.
owns_disk || idle

"$@" &
APP=$!
caddy run --config /srv/Caddyfile --adapter caddyfile &
WEB=$!
trap 'kill -TERM "$APP" 2>/dev/null' TERM INT

# Keep the heartbeat fresh, and hand the disk over when another copy claims it.
while kill -0 "$APP" 2>/dev/null; do
  kill -0 "$WEB" 2>/dev/null || kill -TERM "$APP" 2>/dev/null || true
  date +%s >"$ALIVE"
  if ! owns_disk; then
    kill -TERM "$APP" 2>/dev/null || true
    wait "$APP" || true
    rm -f "$ALIVE"
    idle
  fi
  sleep 1
done

code=0
wait "$APP" || code=$?
owns_disk && rm -f "$ALIVE"
exit "$code"

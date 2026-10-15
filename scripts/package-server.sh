#!/usr/bin/env bash
# Builds the downloadable server bundle the in-app guide points to:
#   dist/sentinel-server-<VERSION>.tar.gz  +  dist/sentinel-server-<VERSION>.SHA256SUMS
# Reproducible (sorted entries, fixed mtime/owner, gzip without timestamp), so anyone
# can rebuild from the tagged source and compare hashes. Run on Linux/macOS/Git Bash
# with GNU tar.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
VERSION="$(tr -d '[:space:]' < "$ROOT/server/VERSION")"
NAME="sentinel-server-$VERSION"
OUT="$ROOT/dist"
STAGE="$(mktemp -d)"
trap 'rm -rf "$STAGE"' EXIT

FILES=(setup-server.sh install-amneziawg.sh nftables-sentinel.nft sentinel-peer.sh
       sentinel-probe.py sentinel-probe.service sentinel-enroll.py sentinel-enroll.service
       server.env.example VERSION)

mkdir -p "$STAGE/$NAME" "$OUT"
for f in "${FILES[@]}"; do
  [ -f "$ROOT/server/$f" ] || { echo "missing server/$f" >&2; exit 1; }
  # Normalise line endings: a CRLF checkout must not produce a broken shell script.
  tr -d '\r' < "$ROOT/server/$f" > "$STAGE/$NAME/$f"
done
chmod 0755 "$STAGE/$NAME"/*.sh "$STAGE/$NAME/sentinel-probe.py" "$STAGE/$NAME/sentinel-enroll.py"
chmod 0644 "$STAGE/$NAME"/*.nft "$STAGE/$NAME"/*.service "$STAGE/$NAME/server.env.example" "$STAGE/$NAME/VERSION"
cp "$ROOT/docs/OPERATIONS.md" "$STAGE/$NAME/README.md"
chmod 0644 "$STAGE/$NAME/README.md"

tar --sort=name --mtime='2026-01-01 00:00:00Z' --owner=0 --group=0 --numeric-owner \
    -C "$STAGE" -cf - "$NAME" | gzip -n -9 > "$OUT/$NAME.tar.gz"
(cd "$OUT" && sha256sum "$NAME.tar.gz" > "$NAME.SHA256SUMS")
cat "$OUT/$NAME.SHA256SUMS"

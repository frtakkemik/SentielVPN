#!/usr/bin/env bash
# Installs the AmneziaWG userspace server (amneziawg-go, MIT) and tools (awg/awg-quick,
# GPL-2.0, server-only) from pinned upstream tags, plus a pinned Go toolchain verified
# against go.dev's published SHA-256. Called by setup-server.sh when AWG_ENABLE=1.
# Idempotent: skips work when the pinned versions are already installed.
set -euo pipefail

AWG_GO_TAG=${AWG_GO_TAG:-v3.1.20260814}
AWG_TOOLS_TAG=${AWG_TOOLS_TAG:-v3.1.20260812}
GO_VERSION=${GO_VERSION:-1.25.14}
PREFIX=/usr/local
STAMP=/usr/local/share/sentinel/amneziawg.stamp
WANT="$AWG_GO_TAG $AWG_TOOLS_TAG $GO_VERSION"

die() { echo "ERROR: $*" >&2; exit 1; }
[[ $EUID -eq 0 ]] || die "run as root"
if [[ -f $STAMP && $(cat "$STAMP") == "$WANT" ]] && command -v amneziawg-go >/dev/null && command -v awg >/dev/null; then
  echo "==> amneziawg already installed ($WANT)"
  exit 0
fi

export DEBIAN_FRONTEND=noninteractive
apt-get install -y -qq git make gcc curl ca-certificates >/dev/null

WORK=$(mktemp -d)
trap 'rm -rf "$WORK"' EXIT
cd "$WORK"

echo "==> Go $GO_VERSION"
TARBALL="go$GO_VERSION.linux-amd64.tar.gz"
curl -fsSL -o "$TARBALL" "https://go.dev/dl/$TARBALL"
EXPECTED=$(curl -fsSL "https://go.dev/dl/?mode=json&include=all" |
  python3 -c "import json,sys; v='go$GO_VERSION'; print(next(f['sha256'] for r in json.load(sys.stdin) if r['version']==v for f in r['files'] if f['filename']=='$TARBALL'))")
ACTUAL=$(sha256sum "$TARBALL" | cut -d' ' -f1)
[[ -n $EXPECTED && $EXPECTED == "$ACTUAL" ]] || die "Go checksum mismatch ($ACTUAL vs $EXPECTED)"
tar -xzf "$TARBALL"
export PATH="$WORK/go/bin:$PATH" GOTOOLCHAIN=local GOFLAGS=-trimpath GOPATH="$WORK/gopath" GOCACHE="$WORK/gocache"

echo "==> amneziawg-go $AWG_GO_TAG"
git clone --quiet --depth 1 --branch "$AWG_GO_TAG" https://github.com/amnezia-vpn/amneziawg-go
make -C amneziawg-go >/dev/null
install -m 0755 amneziawg-go/amneziawg-go "$PREFIX/bin/amneziawg-go"

echo "==> amneziawg-tools $AWG_TOOLS_TAG"
git clone --quiet --depth 1 --branch "$AWG_TOOLS_TAG" https://github.com/amnezia-vpn/amneziawg-tools
make -C amneziawg-tools/src >/dev/null
make -C amneziawg-tools/src install WITH_WGQUICK=yes WITH_SYSTEMDUNITS=yes >/dev/null

install -d "$(dirname "$STAMP")"
echo "$WANT" > "$STAMP"
echo "==> installed: $(amneziawg-go --version 2>&1 | head -1); awg $(awg --version 2>&1 | head -1)"

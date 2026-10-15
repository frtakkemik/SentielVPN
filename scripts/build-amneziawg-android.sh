#!/usr/bin/env bash
# Builds the AmneziaWG Android tunnel library (AAR) from a pinned upstream commit,
# with Sentinel's minimal patches, for use as the second ("blocking-resistant") backend.
#
# Runs on Linux x86_64 (e.g. the local Ubuntu test VM or CI). Requirements:
#   JDK 17, git, curl, unzip, zip, make, gcc + g++ (for elf-cleaner), Android SDK with
#   cmdline-tools whose licenses were accepted by the operator (ANDROID_HOME).
# The upstream Makefile downloads the Go toolchain it pins itself.
#
# Patches (see docs/ADR/0004-blocking-resistance.md):
#   1. Native library renamed libwg-go.so -> libawg-go.so: the official WireGuard AAR
#      ships a library with the same name, and both must coexist in one APK.
#   2. Root-only helper binaries (libwg.so, libwg-quick.so) removed from the AAR:
#      unused by Sentinel and name-clashing with the WireGuard AAR.
# Nothing in the protocol or crypto code is modified.
set -euo pipefail

AWG_REPO=https://github.com/amnezia-vpn/amneziawg-android
AWG_TAG=${AWG_TAG:-v3.1.20260814}
AWG_COMMIT=${AWG_COMMIT:-5c16489e2cd9ed3a0a7a27c7445bba5238132f86}
APP_PACKAGE=${APP_PACKAGE:-com.sentinelvpn}
OUT_DIR=${OUT_DIR:-$PWD/awg-out}

die() { echo "ERROR: $*" >&2; exit 1; }
[[ -n ${ANDROID_HOME:-} && -d $ANDROID_HOME ]] || die "set ANDROID_HOME to an Android SDK"
command -v java >/dev/null || die "JDK 17 required"

WORK=$(mktemp -d)
trap 'rm -rf "$WORK"' EXIT
echo "==> cloning $AWG_TAG"
git clone --quiet --depth 1 --branch "$AWG_TAG" --recurse-submodules --shallow-submodules "$AWG_REPO" "$WORK/src"
cd "$WORK/src"
actual=$(git rev-parse HEAD)
[[ $actual == "$AWG_COMMIT" ]] || die "tag $AWG_TAG resolves to $actual, expected $AWG_COMMIT (tag moved?)"

echo "==> applying Sentinel patches"
sed -i 's/libwg-go\.so/libawg-go.so/g' tunnel/tools/CMakeLists.txt tunnel/tools/libwg-go/Makefile tunnel/build.gradle.kts
sed -i 's/loadSharedLibrary(context, "wg-go")/loadSharedLibrary(context, "awg-go")/' \
  tunnel/src/main/java/org/amnezia/awg/backend/GoBackend.java
grep -q '"awg-go"' tunnel/src/main/java/org/amnezia/awg/backend/GoBackend.java || die "loader patch did not apply"
grep -q 'libawg-go.so' tunnel/tools/libwg-go/Makefile || die "Makefile patch did not apply"

echo "==> building :tunnel:assembleRelease (package $APP_PACKAGE)"
export ANDROID_PACKAGE_NAME=$APP_PACKAGE
./gradlew --no-daemon --console=plain -q :tunnel:assembleRelease

AAR=$(find tunnel/build/outputs/aar -name '*release*.aar' | head -1)
[[ -f $AAR ]] || die "AAR not produced"
cp "$AAR" "$WORK/awg.aar"
# Drop root-only helpers; keep only the userspace library we load.
zip -q -d "$WORK/awg.aar" 'jni/*/libwg.so' 'jni/*/libwg-quick.so' || true
unzip -l "$WORK/awg.aar" | grep -q 'libawg-go.so' || die "libawg-go.so missing from AAR"
unzip -l "$WORK/awg.aar" | grep -qE 'jni/.*/libwg(-go|-quick)?\.so' && die "clashing library still present"

mkdir -p "$OUT_DIR"
NAME="amneziawg-tunnel-$AWG_TAG-sentinel.aar"
cp "$WORK/awg.aar" "$OUT_DIR/$NAME"
( cd "$OUT_DIR" && sha256sum "$NAME" > "$NAME.sha256" )
echo "==> done: $OUT_DIR/$NAME"
cat "$OUT_DIR/$NAME.sha256"

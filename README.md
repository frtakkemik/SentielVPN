# Sentinel VPN (working title)

A privacy-first WireGuard VPN client that proves its claims: Android and iOS, with a shared React Native UI.

> This is a development build. Which features have actually been tested is recorded in `docs/TEST_PLAN.md`. Nothing without a ✅ there counts as verified.

## Status
| Part | Status |
|---|---|
| App shell, state machine, Turkish + English UI, unit tests | ✅ working (Jest + tsc) |
| Android WireGuard tunnel (VpnService + official wireguard-android) | debug APK built ✅; real device + server test pending |
| iOS Packet Tunnel (WireGuardKit) | source code ready, **not built on a Mac** — `docs/IOS_SETUP.md` |
| Server setup (WireGuard, nftables, unbound, probe) | scripts ready, **not run on a real server** — `docs/OPERATIONS.md` |

## Quick start
```bash
cd app
npm ci
npx tsc --noEmit && npx jest
```
Android (on Windows machines whose user path contains non-ASCII characters, use the ASCII toolchain via a drive alias):
```powershell
subst S: "<repo path>"
. S:\scripts\android-env.ps1
cd S:\app\android
.\gradlew.bat assembleDebug
adb install app\build\outputs\apk\debug\app-debug.apk
```
Running the debug APK also needs Metro: `cd S:\app; npx react-native start`, then `adb reverse tcp:8081 tcp:8081`.

## First real connection
1. Run `server/setup-server.sh` on an Ubuntu 24.04 server (`docs/OPERATIONS.md`).
2. In the app: Servers → name → Continue → copy the public key.
3. On the server: `sudo sentinel-peer add <PUBLIC_KEY> my-phone`.
4. Paste the single-line JSON it prints into the app → Home → Connect → check the verification on the Protection screen.

## Documentation
`docs/ARCHITECTURE.md` · `docs/THREAT_MODEL.md` · `docs/PRIVACY_MODEL.md` · `docs/TEST_PLAN.md` · `docs/OPERATIONS.md` · `docs/STORE_COMPLIANCE.md` · `docs/LEGAL_NOTES.md` · `docs/ROADMAP.md` · `docs/IOS_SETUP.md` · `docs/ADR/`

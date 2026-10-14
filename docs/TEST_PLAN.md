# Test Plan

Legend: ✅ passed (with evidence) · ❌ failed · ⏳ not yet run · 🚫 blocked (reason)

## Automated

| Suite | Command | Status |
|---|---|---|
| TypeScript strict typecheck | `cd app && npx tsc --noEmit` | ✅ (2026-10-15) |
| Jest: state machine, provisioning, bridge guards, errors, redaction, app shell | `cd app && npx jest` | ✅ 58/58 (2026-10-15) |
| ESLint | `cd app && npm run lint` | ✅ 0 problems (2026-10-15) |
| Kotlin JVM unit tests (`ProvisioningTest`) | `gradlew testDebugUnitTest` | ✅ 4/4 (2026-10-15) |
| Android debug build (arm64-v8a, x86_64) | `gradlew assembleDebug` | ✅ app-debug.apk, contains libwg-go.so + GoBackend$VpnService (2026-10-15) |
| Android release build (R8 off) | `gradlew assembleRelease` | ⏳ |
| iOS build | Xcode on macOS | 🚫 no macOS in this environment |
| Swift tests for TunnelDoc | — | ⏳ add XCTest target on Mac |

## Device acceptance — Android (per device / OS version)

Prerequisite: one server provisioned with `server/setup-server.sh`. Record device model, Android version, network.

| # | Test | How | Status |
|---|---|---|---|
| A1 | Real connect | Add profile, run `sentinel-peer add`, import, Bağlan | 🚫 no server yet |
| A2 | Handshake | App shows "Son el sıkışma" < 3 min; server `wg show` latest handshake | 🚫 |
| A3 | Probe | Koruma → "Tünel içi doğrulama: Geçti" | 🚫 |
| A4 | IPv4 egress | Browser to an IP echo you control / `curl -4` via Termux; must equal server IP | 🚫 |
| A5 | IPv6 no-bypass | On an IPv6-capable Wi-Fi with `ipv6Egress=false`: `curl -6 https://<v6-only host>` must fail; test-ipv6 style check shows no IPv6 | 🚫 |
| A6 | DNS | Resolver identity check shows the server, not the ISP; `tcpdump -i <wan> port 53` on the router shows nothing from the phone | 🚫 |
| A7 | Handover | Wi-Fi → cellular → Wi-Fi while pinging; record recovery time and state shown | 🚫 |
| A8 | Airplane mode, sleep/Doze 30 min, app swipe-away, reboot with Always-on | state honest after each | 🚫 |
| A9 | Server outage | stop wg on server → app goes to "Bağlantı doğrulanamıyor" within ~3 min; restart → recovers | 🚫 |
| A10 | Permission deny / revoke / another VPN app takes over | correct error text, no false "connected" | 🚫 |
| A11 | Invalid provisioning doc | each issue message shown; nothing stored | ⏳ (unit-tested only) |
| A12 | Kill switch | With and without OS "Block connections without VPN": stop server, verify traffic blocked/leaks; record exactly | 🚫 |
| A13 | Logs | `adb logcat` during full session contains no private key, config, or destinations | 🚫 |
| A14 | Backup | `adb backup`/device transfer excludes app data | 🚫 |
| A15 | Battery / throughput | 1 h idle connected + iperf3 through tunnel on a mid-range device | 🚫 |

## Device acceptance — iOS
Same matrix as Android (I1–I15) after the extension target is built and signed on macOS. Add: memory of the extension under load (Xcode Debug Gauges), on-demand behaviour, `includeAllNetworks` evaluation.

## Server

| # | Test | Status |
|---|---|---|
| H1 | `setup-server.sh` on fresh Ubuntu 24.04; re-run is idempotent | 🚫 no host |
| H2 | Firewall rollback works (do not confirm → old rules restored) | 🚫 |
| H3 | Client isolation: peer A cannot reach peer B tunnel IP | 🚫 |
| H4 | Client cannot reach 169.254.169.254, RFC1918, server SSH via tunnel | 🚫 |
| H5 | `journalctl` and unbound show no client destinations/queries after a session | 🚫 |
| H6 | `sentinel-peer remove` revokes immediately (handshake fails) | 🚫 |

## Release gate
No release while any A1–A13 / H1–H6 item is not ✅ for the target platform.

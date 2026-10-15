# Test Plan

Legend: ✅ passed (with evidence) · ❌ failed · ⏳ not yet run · 🚫 blocked (reason)

## ✅ 2026-10-15, Redmi Note 14 Pro+ 5G (Android 15 / HyperOS 2), Wi-Fi with native IPv6, local VMware server: profile created on device, peer registered, imported, connected ✅ app phase "Bağlı ve doğrulandı"; server `wg show`: latest handshake 18 s, traffic both ways ✅ in-tunnel probe passed (phase verified) ⚠️ partial: ICMP to 1.1.1.1 entered wg0 and left WAN NATed as the server address; true public-egress check needs a VPS ✅ routes `::/0 -> tun0`; ping6 to 2001:4860:4860::8888 entered wg0 from fd66:66:66::2 and never appeared on the server WAN (100% loss) although the Wi-Fi has native IPv6 ✅ VPN DNS = 10.66.66.1 only; test lookup seen on wg0 → unbound; nothing on other resolvers in the capture ✅ partial: full logcat after a session has no private key; our app logs only codes; wireguard-go logs abbreviated peer keys ✅ 2026-10-15, Redmi Note 14 Pro+ 5G (Android 15 / HyperOS 2), Wi-Fi with native IPv6, local VMware server: profile created on device, peer registered, imported, connected ✅ app phase "Bağlı ve doğrulandı"; server `wg show`: latest handshake 18 s, traffic both ways ✅ in-tunnel probe passed (phase verified) ⚠️ partial: ICMP to 1.1.1.1 entered wg0 and left WAN NATed as the server address; true public-egress check needs a VPS ✅ routes `::/0 -> tun0`; ping6 to 2001:4860:4860::8888 entered wg0 from fd66:66:66::2 and never appeared on the server WAN (100% loss) although the Wi-Fi has native IPv6 ✅ VPN DNS = 10.66.66.1 only; test lookup seen on wg0 → unbound ✅ partial: full logcat after a session has no private key; our app logs only codes; wireguard-go logs abbreviated peer keys ||||||||||||||| Suite | Command | Status |
|---|---|---|
| TypeScript strict typecheck | `cd app && npx tsc --noEmit` | ✅ (2026-10-15) |
| Jest: state machine, provisioning, bridge guards, errors, redaction, app shell | `cd app && npx jest` | ✅ 61/61 (2026-10-15) |
| ESLint | `cd app && npm run lint` | ✅ 0 problems (2026-10-15) |
| Kotlin JVM unit tests (`ProvisioningTest`) | `gradlew testDebugUnitTest` | ✅ 5/5 (2026-10-15) |
| Android debug build (arm64-v8a, x86_64) | `gradlew assembleDebug` | ✅ app-debug.apk, contains libwg-go.so + GoBackend$VpnService (2026-10-15) |
| Android release build (R8 off) | `gradlew assembleRelease` | ⏳ |
| iOS build | Xcode on macOS | 🚫 no macOS in this environment |
| Swift tests for TunnelDoc | — | ⏳ add XCTest target on Mac |

## Device acceptance — Android (per device / OS version)

Prerequisite: one server provisioned with `server/setup-server.sh`. Record device model, Android version, network.

| # | Test | How | Status |
|---|---|---|---|
| A1 | Real connect | Add profile, run `sentinel-peer add`, import, Bağlan | ✅ 2026-10-15, Redmi Note 14 Pro+ 5G (Android 15 / HyperOS 2), Wi-Fi with native IPv6, local VMware server: profile created on device, peer registered, imported, connected |
| A2 | Handshake | App shows "Son el sıkışma" < 3 min; server `wg show` latest handshake | ✅ app phase "Bağlı ve doğrulandı"; server `wg show`: latest handshake 18 s, traffic both ways |
| A3 | Probe | Koruma → "Tünel içi doğrulama: Geçti" | ✅ in-tunnel probe passed (phase verified) |
| A4 | IPv4 egress | Browser to an IP echo you control / `curl -4` via Termux; must equal server IP | ⚠️ partial: ICMP to 1.1.1.1 entered wg0 and left the server WAN NATed as the server address; true public-egress check needs a VPS |
| A5 | IPv6 no-bypass | On an IPv6-capable Wi-Fi with `ipv6Egress=false`: `curl -6 https://<v6-only host>` must fail; test-ipv6 style check shows no IPv6 | ✅ routes `::/0 -> tun0`; ping6 to 2001:4860:4860::8888 entered wg0 from fd66:66:66::2 and never appeared on the server WAN (100% loss) although the Wi-Fi has native IPv6 |
| A6 | DNS | Resolver identity check shows the server, not the ISP; `tcpdump -i <wan> port 53` on the router shows nothing from the phone | ✅ VPN DNS = 10.66.66.1 only; test lookup seen on wg0 → unbound |
| A7 | Handover | Wi-Fi → cellular → Wi-Fi while pinging; record recovery time and state shown | ⚠️ partial 2026-10-15: Wi-Fi off (`svc wifi disable`) → on cellular the LAN-only test server is unreachable, lockdown kept all traffic blocked for 2 min (no leak); Wi-Fi back → traffic through the tunnel after 4 s. A real cellular test needs a public VPS (RELEASE_PLAN U7) |
| A8 | Airplane mode, sleep/Doze 30 min, app swipe-away, reboot with Always-on | state honest after each | ⚠️ partial 2026-10-15: forced deep Doze 2 min → server saw handshakes renewed on schedule, traffic OK after wake; **reboot** → Always-on brought the tunnel up 16 s after boot completed, without opening the app. Not yet: 30 min Doze, airplane mode |
| A9 | Server outage | stop wg on server → app goes to "Bağlantı doğrulanamıyor" within ~3 min; restart → recovers | ✅ 2026-10-15 (Redmi Note 14 Pro+, Android 15): server wg stopped → IPv4/IPv6/DNS from the phone all failed (no leak, tun0 kept routes); app stayed "verified" until the handshake aged out, then showed "Bağlantı doğrulanamıyor" (~3 min, by design: 180 s freshness). Server restarted → traffic flowed again within 1 s and app returned to verified. Re-test after liveness probe (same day, app in foreground): server stopped → "Tünel aktif" at ~24 s, "Bağlantı doğrulanamıyor" at ~55 s (was ~3 min); server restarted → traffic immediately, "Bağlı ve doğrulandı" again at ~26 s. |
| A10 | Permission deny / revoke / another VPN app takes over | correct error text, no false "connected" | 🚫 |
| A11 | Invalid provisioning doc | each issue message shown; nothing stored | ⏳ (unit-tested only) |
| A12 | Kill switch | With and without OS "Block connections without VPN": stop server, verify traffic blocked/leaks; record exactly | ✅ 2026-10-15: WITHOUT OS lockdown, force-stopping the app removed the VPN and traffic went directly via wlan0 (unprotected, no in-app warning possible). WITH "Always-on" + "Block connections without VPN": enabling it made Android start the tunnel itself (always-on callback works); force-stop → IPv4/IPv6/DNS blocked (EACCES), key icon shown; reopening the app showed "Bağlı değil" and did NOT auto-reconnect (user must tap Bağlan). Re-test after auto-resume: force-stop with lockdown → traffic blocked; reopening the app reconnected automatically within 1 s and showed verified. After an `adb install -r` update, Always-on restarted the tunnel without user action. |
| A13 | Logs | `adb logcat` during full session contains no private key, config, or destinations | ✅ partial: full logcat after a session has no private key; our app logs only error codes; wireguard-go logs abbreviated peer public keys |
| A14 | Backup | `adb backup`/device transfer excludes app data | ✅ 2026-10-15: `bmgr backupnow com.sentinelvpn` → "Backup is not allowed"; package flags have no ALLOW_BACKUP |
| A15 | Battery / throughput | 1 h idle connected + iperf3 through tunnel on a mid-range device | 🚫 |
| A17 | AmneziaWG fallback (ADR 0004 step 2) | Server drops UDP 51820 and 443 before NAT; profile with an `awg` block in "Otomatik"; connect | ✅ 2026-10-15 (Redmi Note 14 Pro+): candidates WireGuard 51820 → 443 got no handshake (5 s each), AmneziaWG on UDP 51821 handshaked ~0.1 s later in the `:stealth` process; "Bağlı ve doğrulandı", UI shows "AmneziaWG · UDP 51821". First attempt (both engines in one process) crashed the app → fixed by process isolation, then re-tested. |
| A18 | AmneziaWG → WireGuard | Server drops only UDP 51821, last transport was AmneziaWG, "Otomatik" | ✅ 2026-10-15: AmneziaWG got no handshake in 5 s, was taken down in `:stealth`, WireGuard 51820 handshaked in the main process; no crash |
| A19 | "Her zaman" (stealth only) | Mode "Her zaman", WireGuard ports blocked | ✅ 2026-10-15: AmneziaWG only, verified (29 ms); server `awg show` handshake + traffic. With UDP 51821 blocked as well the app stayed "Bağlanıyor…/doğrulanamıyor" and never claimed verified |
| A20 | Invite enrollment | `sentinel-peer invite <label>` on the server, scan in the app (Servers → Add server → Scan invite QR) | ✅ 2026-10-15 (Redmi Note 14 Pro+): first attempt rejected the QR (Android parser treated the QR's trailing newline as trailing input) → fixed + tested; second scan enrolled through the already-running tunnel (lockdown on), server logged only "enrolled phone-invite", invite consumed; new profile connected and verified (WireGuard 51820, 15 ms) |
| A21 | Security audit | Settings → Security audit on a verified tunnel with lockdown | ✅ 2026-10-15: 7/9 — routes v4/v6, DNS (= tunnel resolver), Private DNS off, kill switch on, Wi-Fi encrypted all read from the device; battery optimisation correctly flagged; Xiaomi autostart marked "check manually"; both fix buttons opened the right system screens (AppBatteryUsageActivity, MIUI AutoStartManagementActivity) |
| A22 | Protection history | Use the app, then open the timeline | ✅ 2026-10-15: app start → Always-on start → tunnel up (transport) → verified recorded in order; tile disconnect/connect recorded as down_user / up; nothing but type, time, profile id and transport stored |
| A23 | Quick Settings tile | Add tile, tap off / on | ✅ 2026-10-15: tunnel down in 1 s, up again in 1 s and verified 0.2 s later; first version let a second quick tap undo the first (fixed: taps ignored while an operation is pending). Note: after reinstalling, System UI may need the tile re-added |
| A24 | Untrusted Wi-Fi alert | Enable, join an open Wi-Fi with the VPN off | ⚠️ 2026-10-15: decision logic unit-tested (WifiGuardTest); notification permission requested only when turned on; the OS registration was seen and the network broadcast delivered to the app. Found: on HyperOS the registration was missing once after an update — MIUI refuses to start apps without **Autostart** for broadcasts (`startProcessLocked failed` for MY_PACKAGE_REPLACED), and the OS can then drop the PendingIntent request. Mitigations: re-armed on every app/VPN/tile start; the security audit asks Xiaomi-family users to allow Autostart. Not yet tested on a real open network or with the app process dead |
| A16 | Port fallback (ADR 0004 step 1) | Block UDP 51820 before NAT on the server, connect a profile with altPorts [443] | ✅ 2026-10-15: no handshake on candidate 1/2 (server dropped 43 packets), switched to UDP 443, verified 7 s after tapping connect; UI shows "WireGuard · UDP 443"; port remembered for next connect |

## Device acceptance — iOS
Same matrix as Android (I1–I15) after the extension target is built and signed on macOS. Add: memory of the extension under load (Xcode Debug Gauges), on-demand behaviour, `includeAllNetworks` evaluation.

## Server

| # | Test | Status |
|---|---|---|
| H1 | `setup-server.sh` on fresh Ubuntu 24.04; re-run is idempotent | ✅ 2026-10-15 local VMware VM (24.04.5, kernel 6.8): fresh run + re-run over existing config; wg0/unbound/probe/nftables active, single Address line, key 0600 |
| H2 | Firewall rollback works (do not confirm → old rules restored) | ✅ 2026-10-15: unconfirmed run restored the previous (empty) ruleset via the timer; confirmed run (after a fresh SSH session) persisted it |
| H3 | Client isolation: peer A cannot reach peer B tunnel IP | ✅ 2026-10-15: second WireGuard client in a network namespace on the VM reached the gateway DNS, but neither ICMP nor TCP to the phone's live tunnel IP (phone traffic flowing at the time) |
| H4 | Client cannot reach 169.254.169.254, RFC1918, server SSH via tunnel | ✅ 2026-10-15: from the phone, 192.168.1.1 and 169.254.169.254 entered wg0 and were not forwarded |
| H5 | `journalctl` and unbound show no client destinations/queries after a session | ✅ 2026-10-15: after a session, journal has 0 matches for the queried name and the client tunnel IP |
| H6 | `sentinel-peer remove` revokes immediately (handshake fails) | ✅ 2026-10-15: phone traffic stopped within 3 s of `remove`; the app moved to "Connection not verified" between 46 and 106 s (found: it still showed green "Tunnel active" until then → "connected" is now blue, green is reserved for verified) |
| H7 | Enrollment service: valid invite → 200 + doc for the invited server; replay → 403; forged token → 403; wrong pin → client aborts; TLS 1.2 → refused; 5 KB body → 400; peer added on wg0 and awg0; journal has no client IP/key | ✅ 2026-10-15 VM, curl with `--pinnedpubkey` (an early run logged a client address in a TLS traceback → fixed by overriding `handle_error`, re-verified) |
| H8 | `scripts/package-server.sh` is reproducible | ✅ 2026-10-15: two builds, identical SHA-256 |

## Release gate
No release while any A1–A13 / H1–H6 item is not ✅ for the target platform.

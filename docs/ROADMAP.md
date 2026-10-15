# Roadmap

Product thesis: **a VPN that proves its claims.** Every protection claim in the UI is backed by a live check; differentiators must fit that thesis.

## Milestones
| | Scope | State |
|---|---|---|
| M0 | Audit, docs, ADRs, git hygiene | done |
| M1 | RN shell, strict TS, state machine, TurboModule spec, Turkish strings, tests | done |
| M2 | Android WireGuard tunnel, native state, server scripts, proof screen v1 | code done, Android build — see TEST_PLAN; **live test blocked: needs a server** |
| M3 | iOS packet tunnel + WireGuardKit | sources written, **needs macOS build/sign/test** (`IOS_SETUP.md`) |
| M4 | Repeatable provisioning, signed server catalogue, minimal peer API (only if needed), independent egress/DNS echo host | planned |
| M5 | DNS threat blocking, SBOM/license/advisory CI, store submission | planned |
| M6+ | Differentiators below | planned |

## Differentiators (gated: each needs an ADR + threat-model update first)
1. **Proof screen v2** — independent egress IP check and DNS resolver identity (unique-subdomain lookup answered by our authoritative DNS), IPv6 leak test, exportable redacted report.
2. **Censorship-resistant transport** (high priority for Turkey) — evaluate AmneziaWG and WireGuard-over-TLS/WebSocket (e.g. wstunnel); licences, extension memory, maintenance. "VPN appears blocked on this network" detection.
3. **Network trust rules** — auto-connect on untrusted Wi-Fi. iOS `NEOnDemandRule` SSID matching; Android needs location permission for SSID (opt-in).
4. **Split tunnelling** — Android per-app (`excludeApplication`); iOS cannot do per-app for consumer apps (MDM only) — say so in UI.
5. **Post-quantum PSK** — Rosenpass or ML-KEM from a vetted library; never hand-rolled.
6. **Multi-hop** — entry and exit on different providers.
7. **Privacy-preserving accounts** — anonymous account numbers; unlinkable tokens via RFC 9474 blind RSA / RFC 9578 Privacy Pass.
8. **On-device DNS blocking** — transparent lists; compact structures for the iOS extension memory limit.
9. **Transparency** — open-source client, independent audit before paid tiers, transparency report.
10. **Wi-Fi safety hints** — open networks / captive portals where the OS exposes it.

## Usability & trust additions (2026-10-15 review)

Based on what Mullvad, Proton VPN, IVPN, Windscribe and Obscura ship (see `docs/FEATURES.md` for the user-facing rationale). Ordered by value/effort.

**Tier 1 — cheap, high value, next after the first real tunnel**
11. ✅ *(v1 done 2026-10-15, device-verified)* **QR provisioning** — `sentinel-peer add` also prints a QR (qrencode) of the public provisioning JSON; the app scans it instead of copy/paste. Camera permission only during scanning.
12. **One-tap surfaces** — Android Quick Settings tile + home-screen widget; iOS Control Center control / widget. All show the same honest phase (never "protected" without a handshake).
13. **Plain-language status notification** — "Korunuyorsun · doğrulandı 2 dk önce" / "Bağlantı koptu — trafiğin korunmuyor olabilir", with one action button.
14. **Kill-switch wizard + leak alarm** — guides the user to enable OS Always-on/Block-without-VPN (Android) and *verifies* the result via the diagnostics flags; alerts immediately when the tunnel drops unexpectedly.
15. **Pause for N minutes** — temporary disconnect that reconnects automatically (avoids users turning the VPN off and forgetting).
16. **Trust report ("Güven raporu")** — one screen/share sheet summarising what was verified in this session (handshake, probe, IPv6/DNS behaviour, versions), redacted.

**Tier 2 — after M4 control plane**
17. **Blocking-resistant mode for Turkey** — auto-detect blocked WireGuard and switch to an obfuscated transport; QUIC/HTTP-3-mimicking transports (MASQUE family, as used by Obscura) are the leading candidate alongside AmneziaWG.
18. **Key + IP rotation** — periodic on-device key rotation and new tunnel IP (IVPN-style), reducing long-term linkability on the server.
19. **Server transparency page** — per server: provider, country, owned/rented, RAM-only or not, last audit date. Real data only.
20. **Real tracker/malware blocking counters** — counts of domains actually blocked by the on-device/in-tunnel resolver (measured, not estimated).
21. **Discreet app icon** — alternate icons for users at risk; check store policy.

**Signature features (see FEATURES.md "Sentinel'e özgü 10 fikir")**
24. ✅ *(v1 done 2026-10-15, device-verified: healthy + server-down scenarios)* **Connection Doctor** — automated diagnosis: connectivity, endpoint DNS, captive portal, UDP blocked, MTU probing; plain-Turkish verdict + one-tap fix (e.g. enable blocking-resistant mode). *Tier 1.*
25. **"What does the server know about me?"** — live view of server-side state for this device (key fingerprint, tunnel IP, last handshake, created) + "Forget me" (revoke + delete). Needs M4 authenticated peer API. *Tier 2.*
26. **Bring-your-own-server mode** — first-class support for user-run servers (the open-source `server/` scripts). Already the M2 model; keep it as a product feature. *Tier 1 (docs/UX).*
27. **On-device protection history** — measured protected/unprotected intervals, local only, user can disable/clear. *Tier 1.*
28. **Intent-based setup** — onboarding asks the use case and sets safe defaults with explanations. *Tier 1.*
29. **Local network toggle** — Android route exclusions for RFC1918 / iOS `excludeLocalNetworks`, with risk text. *Tier 1.*
30. **App lock + emergency wipe** — biometric gate for disabling protection/editing profiles; optional instant wipe of profiles and keys. *Tier 2.*
31. **Simple mode** — single large control, large type. *Tier 1.*
32. **Verifiable diskless servers** — RAM-only, reproducible + signed OS image, published hashes (System Transparency model). *Tier 3.*
33. **Account-free access codes** — subject to App Store 3.1 rules (IAP must also be offered). *Tier 2.*

**Tier 3 — strategic differentiators**
22. **Two-party relay** — entry and exit run by different organisations so no single party sees both identity and destinations ("we can't see it either"), cf. Obscura × Mullvad.
23. **Traffic-analysis defence** (DAITA-like padding/cover traffic) — research only; bandwidth/battery heavy.

## Known follow-ups (small)
- Android: enable R8 for release and verify WireGuard keeps working (consumer rules).
- iOS: decide `includeAllNetworks` behaviour after device testing.
- English strings (`src/i18n/en.ts`).
- In-app licence screen.
- CI workflow (lint, typecheck, jest, gradle build + unit tests, gitleaks, OSV-Scanner).

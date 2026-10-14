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

## Known follow-ups (small)
- Android: enable R8 for release and verify WireGuard keeps working (consumer rules).
- iOS: decide `includeAllNetworks` behaviour after device testing.
- English strings (`src/i18n/en.ts`).
- In-app licence screen.
- CI workflow (lint, typecheck, jest, gradle build + unit tests, gitleaks, OSV-Scanner).

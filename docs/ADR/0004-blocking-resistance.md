# ADR 0004 — Blocking-resistant mode ("Erişim engeli modu")

Date: 2026-10-15 · Status: **proposed** (awaiting product decision)

## Context
- Turkish networks have blocked named VPN providers and, according to (mostly vendor) reports, fingerprint standard VPN protocols including WireGuard with DPI, especially during social-media restrictions. Independent measurement is thin; we must not overclaim either the threat or our countermeasure.
- Plain WireGuard is easy to fingerprint: fixed message types/sizes (148-byte initiation, 92-byte response) on UDP.
- Sentinel's rules: no home-grown protocols or crypto; keep WireGuard's security properties; be honest in the UI; measure, don't guess.

## Options considered

| Option | Defeats | Security model | Mobile fit | License / maturity | Cost |
|---|---|---|---|---|---|
| **A. Alternate UDP ports** (e.g. 443/udp alongside 51820, client tries in order) | port-based blocking only | unchanged WireGuard | trivial | none | low |
| **B. AmneziaWG** (WireGuard fork: junk packets, randomized header/size fields, optional protocol-mimicking signature packets) | WireGuard signature DPI | same Noise_IK crypto as WireGuard | Android lib (Apache-2.0, fork of wireguard-android, same API), iOS fork (MIT), Go core (MIT); server: amneziawg-go (MIT) or kernel module (GPL-2.0, server only) | active (Android release v3.1.20260814; repos pushed Sep–Oct 2026); **not on Maven Central → build from source** | medium |
| C. WireGuard over TLS/WebSocket (wstunnel, BSD-3-Clause) | UDP blocking, most DPI | WG inside TLS; adds a TLS layer we must operate | needs an in-process client (Rust via FFI); iOS extension memory risk | mature on servers, no mobile library | high |
| D. Xray/VLESS/REALITY-style proxies | strong DPI | different, proxy-based model; much larger code base | heavy | MPL-2.0 etc. | very high |
| E. QUIC/MASQUE (HTTP/3 mimicry) | DPI, looks like web traffic | IETF standards, but no mature mobile client lib we can embed today | — | emerging | very high |

## Decision (proposed)
1. **Now — A:** server additionally accepts WireGuard on UDP **443** (nftables redirect to the same `wg0`, no second key); provisioning v1 gains optional `altPorts`. The client tries the primary port, then alternates, and the Connection Doctor reports which one worked. No new dependency.
2. **Next — B (the real "Erişim engeli modu"):** add AmneziaWG as a second backend.
   - Server: run `amneziawg-go` on its own interface/port with its own key pair; `sentinel-peer` registers the same client public key on both.
   - Client: build the AmneziaWG Android tunnel library from a **pinned commit** (Go + NDK, reproducible build script in repo); the controller picks the backend per connection. Obfuscation parameters come from the signed/validated provisioning doc with strict bounds.
   - Automatic fallback: when the Doctor sees "no handshake" on plain WireGuard (likely blocking), offer one-tap switch; optional "auto" setting.
3. **Later, only with evidence — C:** TLS transport if real-world measurements show UDP being blocked outright.

## Honesty rules for the UI
- Never say "undetectable" or "unblockable". Say: "Engellemeyi zorlaştırır; garanti değildir."
- Show which transport is active (WireGuard / WireGuard:443 / AmneziaWG) on the proof screen.
- The Doctor reports the measured result of each attempt.

## Consequences
- Two server daemons/keys to operate and monitor; more test matrix (A9–A12 per transport).
- Supply chain: a forked native library built from source — pin commit, record hash, review diffs on update, track upstream WireGuard security fixes.
- iOS: amneziawg-apple must fit the packet-tunnel memory limit — verify on device.

## Legal
Censorship-circumvention features may carry legal and app-store risk in Turkey (BTK has requested removal of mass-market VPN apps). Get counsel's view (LEGAL_NOTES.md, question 4) **before public release** of B; building and testing is not blocked by this.

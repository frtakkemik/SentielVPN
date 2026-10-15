# Threat Model

Scope: Sentinel VPN client (Android, iOS), single self-operated WireGuard server, manual provisioning. STRIDE per trust boundary. "Status" says whether a mitigation is implemented (impl), verified on a device/host (verified), or planned.

## Assets
- Client WireGuard private key (device identity on the server)
- User traffic and DNS queries
- Metadata: client public IP, connection times, destinations (visible to server operator)
- Server private key, host root access
- User's belief about protection state (a wrong "Connected" is itself a security failure)

## Trust boundaries
1. JS ↔ native (TurboModule)
2. App ↔ OS VPN subsystem / iOS extension
3. Device ↔ local network (hostile Wi-Fi, captive portal, censoring ISP)
4. Device ↔ VPN server
5. Operator ↔ server (SSH)
6. Build/dependency supply chain

## Threats and mitigations

| # | Threat | Mitigation | Status |
|---|---|---|---|
| S1 | Hostile Wi-Fi spoofs the VPN server | WireGuard Noise IK: server static key pinned in the provisioning doc | impl |
| S2 | Attacker pastes a malicious provisioning doc (social engineering) | Strict validation; no AllowedIPs accepted (no split-tunnel injection); probe limited to private IPv4; DNS only IP literals; client key must match | impl, unit-tested (TS + Kotlin) |
| S3 | Compromised server/control plane | Server can see destinations/DNS — documented in onboarding, not hidden. Client key never sent anywhere. Future: signed catalogue (M4), multi-hop (M6+) | partial (disclosure) |
| T1 | Tampered stored profile on device | Stored doc re-validated on every load; fail closed to "incomplete" | impl |
| T2 | Swap of encrypted key blobs between profiles | AES-GCM with profile id as AAD (Android) | impl |
| R1 | Operator cannot tell which device is which | Labels in `/etc/sentinel/peers.tsv` (no user identity) | impl |
| I1 | Private key leak via JS bridge | Keys generated/stored natively; bridge carries public data only; `copyPublicKey` looks key up natively | impl |
| I2 | Private key leak via backups/device transfer | Android: `allowBackup=false` + `dataExtractionRules` excluding all domains; Keystore-wrapped. iOS: keychain `AfterFirstUnlockThisDeviceOnly` | impl (Android), iOS unbuilt |
| I3 | Secrets in logs | Native logs only error codes; JS `safeLog` is dev-only + `redact()` (tested); wireguard-go log handler on iOS drops lines; probe service logs nothing | impl |
| I4 | IPv6 bypassing an IPv4-only tunnel | `::/0` always routed; IPv6 ULA always assigned; server drops v6 when egress disabled | impl, **needs device verification** |
| I5 | DNS leak to ISP resolver | Tunnel DNS set to in-tunnel unbound; full-tunnel routes | impl, **needs device verification** |
| I6 | Traffic leak when tunnel drops | Android: only OS "Always-on + Block connections without VPN" is reliable; app shows state and deep-links. iOS: not yet evaluated (`includeAllNetworks` pending) | documented, not verified |
| I7 | Server operator logs | journald volatile 2-day; unbound no query logs; nft rules log nothing; WireGuard keeps last endpoint in RAM | impl on scripts, **not verified on a host** |
| I8 | Tunnel clients reach each other / server internals / cloud metadata | nftables: client isolation, block RFC1918/link-local/metadata, input only DNS+probe from wg0, SSH not from wg0 | impl, not run |
| D1 | Probe used for DoS | Probe bound to tunnel IP only, connection cap, 5 s timeouts | impl |
| D2 | VPN blocked by DPI or port filtering (Turkey) | Doctor detects "no handshake"; ADR 0004: alternate UDP 443 now, AmneziaWG obfuscated transport next (same Noise_IK crypto), TLS transport only with evidence; UI never claims "unblockable" | partial (detection impl); transports planned |
| T3 | Hostile provisioning doc sets extreme obfuscation parameters (DoS, fingerprintable values) | Strict bounds in all three validators; parameters only from the operator's doc | planned with ADR 0004 |
| SC2 | Forked native library (AmneziaWG) lags upstream WireGuard fixes or is tampered | Build from pinned commit with recorded hash; review upstream diffs on update; plain WireGuard stays the default | planned with ADR 0004 |
| S4 | Network attacker intercepts invite enrollment (token theft, forged provisioning doc) | TLS 1.3 to a self-signed key pinned by SPKI SHA-256 from the invite QR; standard hostname check via SAN; returned doc must carry the invited server key and host; only the PUBLIC key is sent | impl, tested on VM + device (wrong pin refused) |
| S5 | Leaked / photographed invite QR | 256-bit single-use token, 1–168 h expiry (default 24 h), only its SHA-256 stored server-side, `sentinel-peer uninvite`; a used invite cannot be replayed | impl, tested (replay → 403) |
| D3 | Enrollment endpoint abused (scans, floods) | Per-source nft rate limit (6 new conns/min), 2 KB body cap, 10 s timeouts, TLS handshake in worker threads, identical 403 for every invite failure (no oracle) | impl |
| I9 | Enrollment service logs client data | No access log; TLS failures logged as "request failed" (no address); success logs only the operator's label | impl, verified in journal |
| E1 | Lost SSH due to firewall change | Ruleset validated with `nft -c`, applied with 60 s auto-rollback unless confirmed | impl |
| E2 | Rooted/jailbroken device | Out of scope as a security boundary; detection is bypassable | accepted |
| SC1 | Malicious dependency update | Exact pins for the WireGuard library; lockfile committed; minimal deps (no nav/state libs); license + advisory review | partial — CI scanning planned |
| U1 | UI claims protection that does not exist | Phase derived from native state + handshake + probe; no fake data; tests assert pressing connect ≠ connected | impl, tested |

## Accepted / open risks
- Operator (us) can observe destinations; mitigated only by policy and later multi-hop.
- Server egress IP is self-reported until an independent echo endpoint exists.
- iOS behaviour entirely unverified until built on macOS.
- No PSK yet (post-quantum PSK is on the roadmap).

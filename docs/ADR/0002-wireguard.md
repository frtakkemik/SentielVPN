# ADR 0002 — WireGuard via official userspace implementations

Date: 2026-10-15 · Status: accepted

## Decision
- Protocol: WireGuard only. No custom protocol or crypto.
- Android: `com.wireguard.android:tunnel:1.0.20260102` (Apache-2.0, published 2026-01-02, official WireGuard LLC artifact; bundles wireguard-go, MIT). Uses `GoBackend` and its bundled `GoBackend$VpnService` (declared in the library manifest with `BIND_VPN_SERVICE`). API was verified from the published sources jar, not guessed.
- iOS: WireGuardKit from the official `wireguard-apple` repository (MIT), in the packet-tunnel extension only. Exact version to be pinned on first macOS build.
- Full tunnel always (`0.0.0.0/0`, `::/0`); AllowedIPs are not configurable from provisioning data.
- Keys: X25519 generated on the device (Android: `com.wireguard.crypto.KeyPair`; iOS: CryptoKit `Curve25519.KeyAgreement`).

## Notable library behaviour (Android GoBackend)
- With a single peer whose AllowedIPs include a default route, GoBackend does not call `allowFamily`, so Android blocks address families that have no route — a built-in leak guard. We additionally route `::/0` and always assign an IPv6 ULA.
- `setState` blocks (DNS resolution of the endpoint retries up to 10 s) → called only on our serial executor.
- `isAlwaysOn`/`isLockdownEnabled` require the VPN service to be running and API 29+; reported as `unknown` otherwise.

## Rejected
- Kernel WireGuard via root (`WgQuickBackend`): needs root.
- OpenVPN/IPsec: larger attack surface/complexity for no MVP benefit.

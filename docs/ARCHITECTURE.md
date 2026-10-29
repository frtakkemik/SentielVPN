# Architecture

Status: M0–M2 implemented (Android built), M3 sources written (iOS **not built**), server scripts written (**not run against a real host**). See `TEST_PLAN.md` for what is verified.

## Components

```
┌─────────────────────────── phone ───────────────────────────┐
│ React Native UI (TypeScript, Hermes)                        │
│   src/vpn/stateMachine.ts   pure reducer + derivePhase()    │
│   src/vpn/VpnContext.tsx    subscriptions, polling, actions │
│   src/vpn/VpnProvider.ts    typed provider over TurboModule │
│   src/vpn/nativeGuards.ts   runtime validation of payloads  │
│ ───────────── TurboModule "SentinelVpn" (no secrets) ────── │
│ Android (Kotlin)                 │ iOS (Swift + ObjC++ glue) │
│  SentinelVpnModule               │  SentinelVpnModule.mm     │
│  TunnelController (serial exec)  │  SentinelVpnManager       │
│  ProfileStore + KeyVault         │  SharedKeychain           │
│  GoBackend (wireguard-go)        │  NETunnelProviderManager  │
│  GoBackend$VpnService            │  ─ extension process ─    │
│  RemoteAwgTransport ─ Binder ─┐  │                           │
│  ─ :stealth process ─         │  │                           │
│  StealthService + AmneziaWG ◄─┘  │                           │
│                                  │  PacketTunnelProvider     │
│                                  │  WireGuardKit (wg-go)     │
└───────────────────────────────────┴──────────────────────────┘
            │ WireGuard/UDP                     
┌───────────▼──────────── server (Ubuntu 24.04) ──────────────┐
│ wg0 10.66.66.1/24 (+ fd66:66:66::1/64 if IPv6 egress)        │
│ awg0 10.66.67.1/24 UDP 51821 (AmneziaWG, same server key)    │
│ UDP 443 → 51820 redirect (alternate port)                    │
│ nftables: default-deny, client isolation, no private dests  │
│ unbound on 10.66.66.1 (no query logs)                        │
│ sentinel-probe on 10.66.66.1:8787 (tunnel-only)              │
│ sentinel-peer (public keys only)                             │
└──────────────────────────────────────────────────────────────┘
```

There is no control-plane API yet (M4). Provisioning is manual and two-step, which keeps the private key on the phone:

1. App → "Sunucu ekle": native code generates an X25519 key pair; only the public key is shown.
2. Operator → `sudo sentinel-peer add <PUBKEY> <label>` → prints a provisioning JSON (no secrets).
3. App → paste JSON → native validates (`Provisioning.kt` / `TunnelDoc.swift`) and stores it.

## Transports (ADR 0004)
Per connection the Android controller tries: last working transport, WireGuard on the primary port, `altPorts`, then AmneziaWG (`awg` block), waiting 5 s for a handshake on each. AmneziaWG runs in the separate `:stealth` process because its Go runtime cannot share a process with the official WireGuard library. iOS currently offers WireGuard (+ alternate ports) only and reports `hasStealth: false`.

## Provisioning document v1

```json
{"v":1,"endpoint":"vpn.example.net:51820","serverPublicKey":"…=","clientPublicKey":"…=",
 "addresses":["10.66.66.2/32","fd66:66:66::2/128"],"ipv6Egress":false,
 "dns":["10.66.66.1"],"mtu":1280,"persistentKeepalive":25,"probe":"10.66.66.1:8787"}
```

Rules (identical in TS, Kotlin, Swift; each has tests on the platforms we can run):
- `clientPublicKey` must equal the draft's key (catches pasting another device's document).
- Exactly one IPv4 /32 **and** one IPv6 /128. The IPv6 ULA is assigned even when the server has no IPv6 egress so both OSes route `::/0` into the tunnel, where the server drops it. (WireGuardKit on iOS does not install IPv6 routes without an IPv6 address — without this IPv6 would bypass the tunnel.)
- No AllowedIPs field: the client always routes `0.0.0.0/0, ::/0`.
- `probe` must be a private IPv4 literal; DNS servers must be IP literals. No DNS lookups during validation.
- Max 4 KiB, MTU 1280–1420, keepalive 0–120.

## Connection state

Native reports raw tunnel state (`down|connecting|up|disconnecting`) with a monotonically increasing `seq`. JS stores facts and derives the phase:

| Phase | Condition |
|---|---|
| notConfigured | tunnel down, no complete profile |
| disconnected | tunnel down, no error |
| permissionRequired | PERMISSION_DENIED / NOT_AUTHORIZED |
| failed | tunnel down with any other error |
| connecting | native connecting, connect pending, **or tunnel up without any handshake yet** |
| connected | tunnel up + handshake < 180 s |
| verified | connected + successful in-tunnel probe in this session < 10 min |
| reconnecting | tunnel up, last handshake ≥ 180 s (WireGuard REJECT_AFTER_TIME) |
| disconnecting | native disconnecting or disconnect pending |

Pressing "Connect" never produces `connected` by itself (tested).

## Concurrency

- Android: `TunnelController` runs every state change on one serial executor; JS additionally guards with `commandInFlight`. GoBackend's own DOWN callback is classified as "ours" vs "external" with `expectingDown`.
- iOS: `SentinelVpnManager` serializes on one dispatch queue; system status arrives via `NEVPNStatusDidChange`.
- JS subscribes to events before the first `getStatus()`; the seq guard drops whichever is older. Re-sync on app foreground.

## Verification probe

`SENTINEL-PROBE 1` over TCP to `10.66.66.1:8787`, reachable only through the tunnel. The server echoes the source tunnel IP; since WireGuard binds source IPs to peer keys, a match proves the app's traffic traversed the tunnel as this peer. The egress IP shown is **what the server reports about itself** — not an independent measurement (planned in M4 with a separate echo host we operate).

## Repository layout

```
app/                 React Native app (android/, ios/, src/, __tests__/)
app/ios/Shared/      Swift shared by app + extension (TunnelDoc, SharedKeychain)
app/ios/SentinelTunnel/  Packet tunnel extension sources (target created in Xcode, see IOS_SETUP.md)
server/              setup-server.sh, sentinel-peer.sh, nftables template, probe service
scripts/             developer environment helpers
docs/                this documentation
```

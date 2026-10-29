# iOS Setup (macOS + Xcode) — M3

Status: Swift/ObjC++ sources are in the repo but **have never been compiled**. Expect to fix small compile errors on first build. Nothing about iOS is verified.

Sources:
| File | Target(s) |
|---|---|
| `app/ios/SentinelVPN/SentinelVpnModule.{h,mm}` | SentinelVPN (app) |
| `app/ios/SentinelVPN/SentinelVpnManager.swift` | SentinelVPN |
| `app/ios/SentinelVPN/QrScannerViewController.swift` (AVFoundation QR scanner; Info.plist has NSCameraUsageDescription) | SentinelVPN |
| `app/ios/SentinelVPN/SentinelVPN.entitlements` | SentinelVPN |
| `app/ios/Shared/TunnelDoc.swift`, `app/ios/Shared/SharedKeychain.swift` | **both** SentinelVPN and SentinelTunnel |
| `app/ios/SentinelTunnel/PacketTunnelProvider.swift`, `Info.plist`, `SentinelTunnel.entitlements` | SentinelTunnel (extension) |

## 0. Prerequisites
- Xcode (current stable), CocoaPods, Node ≥ 22.11, Ruby (Gemfile in `app/`).
- Go toolchain (`brew install go`) — WireGuardKit compiles wireguard-go.
- Apple Developer **organization** account with the Network Extension capability (see `STORE_COMPLIANCE.md`). A real iPhone: the simulator cannot run packet tunnels.

## 1. JS deps and pods
```bash
cd app
npm ci
bundle install
cd ios && bundle exec pod install && cd ..
open ios/SentinelVPN.xcworkspace
```
`pod install` runs codegen; it generates `SentinelVpnSpec` from `src/native/NativeSentinelVpn.ts` (configured in `package.json` → `codegenConfig`, including `ios.modulesProvider`).

## 2. App target (SentinelVPN)
1. Add the files `SentinelVpnModule.h/.mm`, `SentinelVpnManager.swift`, `Shared/TunnelDoc.swift`, `Shared/SharedKeychain.swift` to the **SentinelVPN** target. If Xcode offers a bridging header, accept it (the .mm imports `SentinelVPN-Swift.h`).
2. Signing & Capabilities: set your Team; bundle id e.g. `com.yourorg.sentinelvpn`.
3. Add capability **Network Extensions** → tick *Packet Tunnel*.
4. Add capability **Keychain Sharing** → group `com.sentinelvpn.shared` (Xcode prefixes the team id; it must match `SentinelKeychainGroup` in Info.plist, already `$(AppIdentifierPrefix)com.sentinelvpn.shared`).
5. Point *Code Signing Entitlements* to `SentinelVPN/SentinelVPN.entitlements` (or let Xcode manage it and compare).

## 3. Extension target (SentinelTunnel)
1. File → New → Target → **Network Extension**, name `SentinelTunnel`, provider type *Packet Tunnel*. Bundle id **must be** `<app bundle id>.tunnel` (the manager uses `Bundle.main.bundleIdentifier + ".tunnel"`).
2. Delete the generated `PacketTunnelProvider.swift`/Info.plist and add the repo files from `app/ios/SentinelTunnel/` instead, plus `Shared/TunnelDoc.swift` and `Shared/SharedKeychain.swift`.
3. Same Team, capabilities **Network Extensions (Packet Tunnel)** and **Keychain Sharing** (`com.sentinelvpn.shared`); entitlements file `SentinelTunnel/SentinelTunnel.entitlements`.
4. Deployment target: same as the app.

## 4. WireGuardKit
Follow the current README of the official repository `https://git.zx2c4.com/wireguard-apple` ("WireGuardKit integration"). At the time of writing it requires:
1. File → Add Package Dependencies → `https://git.zx2c4.com/wireguard-apple`, pin an **exact** release/commit (record it in `THIRD_PARTY_NOTICES.md`). Add product **WireGuardKit** to the **SentinelTunnel** target only (the app uses CryptoKit for key generation and does not link WireGuardKit).
2. Add an *External Build System* target (e.g. `WireGuardGoBridgeiOS`) whose build tool is `/usr/bin/make`, directory `${BUILD_DIR%Build/*}SourcePackages/checkouts/wireguard-apple/Sources/WireGuardKitGo`, build settings `SDKROOT=iphoneos`.
3. Make `SentinelTunnel` depend on that target.
Verify each step against the README — do not trust this summary if they differ.

## 5. Build & first run
1. Build the extension alone first (fix compile errors there — it is small).
2. Run the app on a device. Onboarding → Sunucular → create profile → `sentinel-peer add` on the server → paste JSON.
3. Connect: iOS asks to "Add VPN Configurations" once.
4. Debug the extension: Xcode → Debug → Attach to Process → `SentinelTunnel`.

## 6. Verify (fill in TEST_PLAN.md, iOS column)
- Extension memory under load (Debug Gauges) — must stay well below the system limit.
- IPv6: with `ipv6Egress=false`, IPv6 must not bypass (the ULA address makes WireGuardKit install `::/0`; confirm with a v6-only host).
- What happens to traffic when the tunnel drops; then evaluate `includeAllNetworks`/`enforceRoutes` on `NETunnelProviderProtocol` before promising any kill switch on iOS.
- `diagnostics` shows real handshake/bytes via `sendProviderMessage("stats")`.

## 7. Release files to add to the targets
- App target: `SentinelVPN/en.lproj` and `tr.lproj` (`Localizable.strings`, `InfoPlist.strings`) — drag into Xcode, tick the SentinelVPN target; Project > Info > Localizations must list English and Turkish.
- App target: `SentinelVPN/Enroller.swift` and `Shared/Invite.swift` (invite enrollment; pinned TLS). Verify on device: scan an invite from `sentinel-peer invite`, and with a wrong pin (edit one character of the QR JSON) the app must show ENROLL_PIN_MISMATCH.
- Extension target: `SentinelTunnel/PrivacyInfo.xcprivacy`. App target already has `SentinelVPN/PrivacyInfo.xcprivacy`.
- Product > Archive, then Xcode Organizer > Generate Privacy Report: every required-reason API must be covered by the two manifests.
- `ITSAppUsesNonExemptEncryption` is YES (standard crypto in a VPN); see `docs/store/APP_STORE.md` for the export-compliance steps.

## Known gaps in the iOS sources
- Blocking-resistant mode (AmneziaWG, ADR 0004) is Android-only; iOS reports `hasStealth: false` and only tries WireGuard plus `altPorts`. Integrating amneziawg-apple needs a macOS build and an on-device memory check of the extension.
- `alwaysOn`/`lockdown` diagnostics are reported as `unknown` (no reliable public API).
- No on-demand rules yet (roadmap: network trust rules).
- `openSystemVpnSettings` opens the app's Settings page; iOS has no public deep link to VPN settings.

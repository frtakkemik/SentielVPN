# App Store — listing and review answers (v1, BYO, iOS: WireGuard only)

iOS v1 has no blocking-resistant mode (AmneziaWG is Android-only, ADR 0004); do not mention it in the iOS listing.

## Listing
| Field | Limit | Türkçe | English |
|---|---|---|---|
| Name | 30 | Sentinel VPN | Sentinel VPN |
| Subtitle | 30 | Kendi sunucuna, kanıtlı VPN | VPN to your server, verified |
| Promotional text | 170 | Takip yok, hesap yok. Bağlantının gerçekten tünelden geçtiğini ölçer ve gösterir. | No tracking, no account. Measures and shows that your connection really goes through the tunnel. |
| Keywords | 100 | wireguard,vpn,gizlilik,sunucu,güvenli,kendi sunucu,tünel,dns | wireguard,vpn,privacy,self-hosted,server,secure,tunnel,dns |

Description: reuse the Play text from `GOOGLE_PLAY.md` **without** the "Erişim engeli modu / Blocking-resistant mode" bullet and with the iOS kill-switch note: "iOS manages what happens when the tunnel drops."

## App Privacy ("nutrition label")
- Data collection: **Data Not Collected**.
- Tracking: **No**. `PrivacyInfo.xcprivacy` (app + extension) declare no collected data and no tracking.

## Guideline 5.4 (VPN apps)
- Submitted from an **organization** developer account (RELEASE_PLAN U1–U3).
- Uses `NEPacketTunnelProvider` / `NETunnelProviderManager`.
- Does not sell, use or disclose data to third parties; privacy policy URL set (RELEASE_PLAN U5).
- Clear statement in the description of what the app does and that the user supplies the server.

## Export compliance
- `ITSAppUsesNonExemptEncryption = YES` in `Info.plist` (standard encryption for a VPN; not exempt).
- In App Store Connect answer: uses encryption → standard algorithms → not proprietary.
- 👤 File the **annual self-classification report** with the U.S. BIS (mass-market, ECCN 5D992.c) by Feb 1 each year, and keep a copy; App Store Connect may also ask for the French encryption declaration if distributing in France.

## Review notes (template)
```
Sentinel VPN is a WireGuard client for servers the user sets up themselves (no accounts, no purchases).
To test: Servers → Add server → "Scan invite QR code" → scan one of the attached invite QR codes
→ Connect → approve the VPN configuration prompt. Each invite works once (one per device).
Invites valid until <date>: <QR images attached>
The server is operated by us only for review; it keeps no traffic or DNS logs.
```
Create the invites on the review server with `sentinel-peer invite app-review-1 168` (… `-2`, `-3`). Each reviewer device generates its own key and enrolls itself; nothing private is shared with Apple.

## Build
Mac only — `docs/IOS_SETUP.md` §1–7. Archive with the Release configuration, upload with Xcode Organizer, TestFlight internal testing first.

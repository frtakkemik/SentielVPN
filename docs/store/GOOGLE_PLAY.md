# Google Play — listing and policy answers (v1, BYO)

Everything here must stay true for the build being submitted. Source of truth for behaviour:
`docs/PRIVACY_MODEL.md`, `docs/THREAT_MODEL.md`, `app/src/legal/privacyPolicy.ts`.

## Listing

| Field | Limit | Türkçe | English |
|---|---|---|---|
| App name | 30 | Sentinel VPN | Sentinel VPN |
| Short description | 80 | Kendi sunucuna WireGuard VPN. Takip yok; bağlantıyı ölçerek kanıtlar. | WireGuard VPN to your own server. No tracking; proves the connection. |

> The name must be cleared first (RELEASE_PLAN U10): search the store and trademark registers for "Sentinel VPN".

### Full description — Türkçe (≤ 4000)
```
Sentinel VPN, kendi kurduğun sunucuya WireGuard ile bağlanan, abartısız bir VPN uygulamasıdır.

NEDEN FARKLI
• Kanıt, iddia değil: "Bağlı ve doğrulandı" yalnızca tünel açık, sunucuyla el sıkışma güncel ve sunucu trafiğinin gerçekten tünelden geldiğini doğruladığında görünür.
• Canlı kanıt paneli: el sıkışma zamanı, ölçülen gecikme, tünel trafiği — hepsi ölçülür, hiçbiri tahmin değildir.
• Bağlantı Doktoru: bağlanamadığında sorunu adım adım bulur (Wi-Fi giriş sayfası, başka VPN uygulaması, izin, sunucu yanıtı) ve ne yapman gerektiğini söyler.
• Erişim engeli modu: VPN trafiğinin engellendiği ağlarda bağlantıyı AmneziaWG ile olağan UDP trafiğine benzeterek dener. Engellemeyi zorlaştırır; garanti değildir.
• Otomatik port değişimi: ana port engelliyse alternatif portu dener.
• Güvenlik denetimi: tek dokunuşla DNS/IPv6 sızıntısı, kill switch, pil optimizasyonu ve Özel DNS çakışmasını cihazın kendi ayarlarından kontrol eder; her sorun için tek dokunuş düzeltme.
• Koruma geçmişi: ne zaman korunduğunu ve bağlantının neden kesildiğini gösterir — yalnızca cihazında, 7 gün.
• Güvenilmeyen Wi-Fi uyarısı: VPN kapalıyken şifresiz bir ağa bağlanırsan uyarır.
• Hızlı Ayarlar kutucuğu ve QR davetle cihaz ekleme (sunucuya SSH gerekmez).

GİZLİLİK
• Hesap yok, reklam yok, analitik veya hata raporlama SDK'sı yok.
• Özel anahtar cihazında üretilir, şifreli saklanır ve cihazdan hiç çıkmaz.
• Kamera yalnızca QR okuturken açılır; görüntü kaydedilmez.

NASIL ÇALIŞIR
1. Küçük bir Linux sunucu kirala (Ubuntu 24.04).
2. Uygulamadaki rehberdeki komutlarla Sentinel sunucu betiğini kur.
3. Uygulamada profil oluştur, sunucunun gösterdiği QR kodu okut, bağlan.

DÜRÜST NOTLAR
• Sunucuyu işleten taraf trafiğinin hangi adreslere gittiğini görebilir; en iyisi sunucuyu kendin işletmen.
• Android'de tünel düştüğünde trafiği engellemek için sistemdeki "Her zaman açık VPN" ve "VPN olmadan bağlantıları engelle" ayarlarını açmalısın; uygulama seni oraya yönlendirir.
• Bu uygulama sunucu sağlamaz.
```

### Full description — English (≤ 4000)
```
Sentinel VPN connects to a server you set up yourself, over WireGuard — and never claims more than it can measure.

WHY IT IS DIFFERENT
• Proof, not promises: "Connected and verified" appears only when the tunnel is up, the handshake is fresh and your server confirms your traffic really arrives through the tunnel.
• Live proof panel: handshake age, measured latency, tunnel traffic — all measured, nothing estimated.
• Connection Doctor: when you cannot connect, it finds the cause step by step (Wi-Fi sign-in page, another VPN app, permission, server answer) and tells you what to do.
• Blocking-resistant mode: on networks that block VPN traffic, tries AmneziaWG, which makes the traffic look like ordinary UDP. Makes blocking harder; it is not a guarantee.
• Automatic port switching: if the main port is blocked, an alternate port is tried.
• Security audit: one tap checks DNS/IPv6 leaks, the kill switch, battery optimisation and Private DNS conflicts from the device's own settings, with a one-tap fix for each.
• Protection history: shows when you were protected and why the connection dropped — on your device only, 7 days.
• Untrusted Wi-Fi alert: warns you when you join an unencrypted network with the VPN off.
• Quick Settings tile, and adding devices with a QR invite (no SSH to the server).

PRIVACY
• No account, no ads, no analytics or crash-reporting SDK.
• Your private key is generated on your device, stored encrypted and never leaves it.
• The camera opens only to scan a QR code; nothing is recorded.

HOW IT WORKS
1. Rent a small Linux server (Ubuntu 24.04).
2. Install the Sentinel server script with the commands from the in-app guide.
3. Create a profile in the app, scan the QR code the server shows, connect.

HONEST NOTES
• Whoever runs the server can see which addresses your traffic goes to; ideally, run it yourself.
• On Android, to block traffic when the tunnel drops, turn on "Always-on VPN" and "Block connections without VPN" in system settings; the app takes you there.
• This app does not provide servers.
```

## VpnService declaration (Play Console → App content → VPN service)
- Core functionality: **yes**, the app is a VPN client; the VPN is its primary purpose.
- What the VPN does: creates an encrypted WireGuard (or AmneziaWG) tunnel from the device to a server **the user configured**; all device traffic is routed through it.
- Data: the app does **not** collect, log, sell or share user traffic or personal data; it does not redirect or manipulate traffic, does not inject ads, does not bypass monetisation of other apps.
- Encryption: yes, WireGuard (Curve25519, ChaCha20-Poly1305, BLAKE2s).
- Video (👤 record on device): create profile → scan QR → connect → "Connected and verified" → open Protection screen → disconnect.

## Data safety form
| Question | Answer | Why |
|---|---|---|
| Does the app collect or share any of the required user data types? | **No** | No data leaves the device to the developer or third parties |
| Is all of the user data collected by your app encrypted in transit? | n/a (nothing collected) | |
| Do you provide a way for users to request that their data is deleted? | n/a — data exists only on the device; deleting a profile or uninstalling removes it | |
| Camera | Not "collected": frames are processed on-device only, never stored or transmitted | Google's definition of collection = transmitted off device |
| Network traffic | Not collected: it goes to the user's own server, not to the developer | |

## Other forms
- **Target audience:** 13+ (not designed for children). **Ads:** none. **In-app purchases:** none.
- **Content rating (IARC):** utility, no user-generated content, no sharing, no location → "Everyone"/PEGI 3 expected.
- **App access (reviewer):** "The app connects to a server the user runs. For review: Servers → Add server → Scan invite QR code → scan the attached QR → Connect → approve the VPN prompt." Attach a fresh invite from the dedicated **review server** (RELEASE_PLAN U7): `sentinel-peer invite play-review 168` (7 days; one invite per reviewer device — attach 2–3). Keep the server running during review.
- **Permissions:** `CAMERA` — QR scanning only, requested when the user taps "Scan QR code". `POST_NOTIFICATIONS` — only for the opt-in untrusted Wi-Fi alert, requested when the user turns it on. `RECEIVE_BOOT_COMPLETED` — re-arms that alert after a reboot. `INTERNET`, `ACCESS_NETWORK_STATE`.
- **Foreground service:** none declared (the VPN runs as a bound `VpnService`).

## Graphics
- `docs/store/assets/icon-512.png` (512×512, full bleed; Play applies the mask) and `feature-1024x500.png`, rendered from `assets/src/*.html` with headless Edge/Chrome (`--screenshot --window-size=…`).
- 👤 Phone screenshots (2–8): take them on the review server (U7) so no private details show: Home (verified), Live proof, Security audit, Protection history, Servers (invite), Connection Doctor.

## Build to upload
```powershell
. S:\scripts\android-env.ps1; cd S:\app\android
.\gradlew.bat bundleRelease   # uses SENTINEL_UPLOAD_* from %USERPROFILE%\.gradle\gradle.properties
```
Upload `app/android/app/build/outputs/bundle/release/app-release.aab`. Bump `versionCode` for every upload.
Before uploading: `cd app && RELEASE=1 npx jest legal` (fails while publisher/URLs are unset).

# Sentinel VPN (çalışma adı)

İddialarını kanıtlayan, gizlilik öncelikli WireGuard VPN istemcisi: Android ve iOS, ortak React Native arayüzü.

> Bu bir geliştirme sürümüdür. Hangi özelliğin gerçekten test edildiği `docs/TEST_PLAN.md` içinde yazılıdır. Orada ✅ olmayan hiçbir şey doğrulanmış sayılmaz.

## Durum
| Parça | Durum |
|---|---|
| Uygulama kabuğu, state machine, Türkçe arayüz, unit testler | ✅ çalışıyor (Jest + tsc) |
| Android WireGuard tüneli (VpnService + resmi wireguard-android) | debug APK derlendi ✅; gerçek cihaz + sunucu testi bekliyor |
| iOS Packet Tunnel (WireGuardKit) | kaynak kod hazır, **Mac'te derlenmedi** — `docs/IOS_SETUP.md` |
| Sunucu kurulumu (WireGuard, nftables, unbound, probe) | betikler hazır, **gerçek sunucuda çalıştırılmadı** — `docs/OPERATIONS.md` |

## Hızlı başlangıç
```bash
cd app
npm ci
npx tsc --noEmit && npx jest
```
Android (bu Windows makinesinde kullanıcı yolunda "ı" olduğu için ASCII araç zinciri kullanılır):
```powershell
subst S: "C:\Users\FıratAkkemik\Desktop\User\vpnapp"
. S:\scripts\android-env.ps1
cd S:\app\android
.\gradlew.bat assembleDebug
adb install app\build\outputs\apk\debug\app-debug.apk
```
Debug APK'yı çalıştırmak için ayrıca Metro gerekir: `cd S:\app; npx react-native start`, sonra `adb reverse tcp:8081 tcp:8081`.

## İlk gerçek bağlantı
1. Ubuntu 24.04 bir sunucuda `server/setup-server.sh` çalıştır (`docs/OPERATIONS.md`).
2. Uygulamada Sunucular → isim → Devam → açık anahtarı kopyala.
3. Sunucuda `sudo sentinel-peer add <AÇIK_ANAHTAR> telefonum`.
4. Çıkan tek satır JSON'u uygulamaya yapıştır → Ana Sayfa → Bağlan → Koruma ekranında doğrulamayı kontrol et.

## Dokümanlar
`docs/ARCHITECTURE.md` · `docs/THREAT_MODEL.md` · `docs/PRIVACY_MODEL.md` · `docs/TEST_PLAN.md` · `docs/OPERATIONS.md` · `docs/STORE_COMPLIANCE.md` · `docs/LEGAL_NOTES.md` · `docs/ROADMAP.md` · `docs/IOS_SETUP.md` · `docs/ADR/`

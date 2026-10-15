# Yayın Planı — v1.0 (Google Play + App Store)

Karar (2026-10-15): **v1 = "kendi sunucunu getir" (BYO)**. Uygulama ücretsiz; hesap, ödeme, backend yok. Kullanıcı kendi sunucusunu `server/setup-server.sh` ile kurar ve QR ile ekler. **v2 = hizmet** (biz sunucu işletiriz + abonelik); ayrı bir karar ve iş paketi.
Diller: Türkçe + İngilizce (cihaz diline göre). Şirket: henüz yok.

Durum işaretleri: ✅ bitti · 🔧 kod tarafında yapılıyor · 👤 senin yapman gereken · ⏳ bekliyor

## 1. Senin yapman gerekenler (kodla çözülemez)

| # | İş | Neden | Not |
|---|---|---|---|
| U1 | 👤 **Şirket kur** (limited önerilir) | Apple ve Google VPN uygulamalarını yalnızca kurumsal hesaplardan kabul eder | Şahıs şirketinin "organization" olarak kabulü belirsiz; mali müşavirle doğrula |
| U2 | 👤 **D-U-N-S numarası** al | Apple kurumsal hesabı ve Google kurum doğrulaması için | Ücretsiz; Apple'ın D-U-N-S arama sayfasından başvurulur, birkaç gün–birkaç hafta sürer |
| U3 | 👤 **Apple Developer Program** (kurumsal, 99 USD/yıl) | App Store | Yasal yetkili kişi başvurmalı |
| U4 | 👤 **Google Play Console** (kurumsal, 25 USD tek sefer) + kurum doğrulaması | Play | Yeni kişisel hesaplar için 12 test kullanıcısı / 14 gün kapalı test zorunluluğu kurumsal hesapta yok |
| U5 | 👤 **Alan adı + basit web sitesi** | Gizlilik politikası URL'si, destek e-postası, sunucu kurulum rehberi zorunlu | `docs/legal/` altındaki metinler oraya konur |
| U6 | 👤 **Hukuki görüş** (BTK / 5651, engel aşma özelliği) | Türkiye mağazalarında risk; LEGAL_NOTES soru 4 | "Erişim engeli modu"nu TR mağaza sürümünde açıp açmama kararı buna bağlı |
| U7 | 👤 **Herkese açık bir test VPS'i** (ör. Hetzner, ~5 €/ay) | (a) mağaza incelemecileri için çalışan demo sunucu zorunlu, (b) A4 gerçek çıkış testi, (c) gerçek DPI testi | Kurulumu ben yaparım, sen hesabı açarsın |
| U8 | 👤 **Mac + gerçek iPhone** ile iOS derleme ve test | iOS hiç derlenmedi | `docs/IOS_SETUP.md` |
| U9 | 👤 **Upload anahtarı** oluştur ve sakla (komut aşağıda) | Play App Signing | Anahtar asla repoya girmez |
| U10 | 👤 **İsim kontrolü**: "Sentinel VPN" adının mağazalarda ve marka sicillerinde (TÜRKPATENT, EUIPO, USPTO) boş olduğunu doğrula | Aynı adlı uygulama/marka varsa ret veya hukuki risk | Gerekirse isim değişir; kodda: `app_name`, `appName` |
| U11 | 👤 **Proje lisansı kararı** (kapalı / açık kaynak) | Sunucu paketi herkese dağıtılacak; kullanıcı root olarak çalıştıracağı betiği inceleyebilmeli | Açık kaynak güveni artırır; karar senin |
| U12 | 👤 `app/src/config/release.ts` değerlerini doldur (yayıncı adı, e-posta, gizlilik URL'si, indirme adresi) | Uygulama içi gizlilik politikası ve rehber komutları | `RELEASE=1 npx jest legal` doldurulana kadar başarısız olur |

Upload anahtarı (Windows, repo dışında):
```powershell
& "C:\Android\jdk17\bin\keytool.exe" -genkeypair -v -keystore C:\Android\keys\sentinel-upload.jks -alias sentinel-upload -keyalg RSA -keysize 4096 -validity 10000
```
Sonra `%USERPROFILE%\.gradle\gradle.properties` içine `SENTINEL_UPLOAD_STORE_FILE`, `SENTINEL_UPLOAD_STORE_PASSWORD`, `SENTINEL_UPLOAD_KEY_ALIAS`, `SENTINEL_UPLOAD_KEY_PASSWORD`.

## 2. Mağaza gereksinimleri (kod/doküman tarafı)

### Google Play
| # | Gereksinim | Durum |
|---|---|---|
| P1 | Hedef API 35+ (biz 36) | ✅ |
| P2 | 16 KB sayfa hizalı native kütüphaneler (Android 15+ cihazlar) | ✅ tüm .so dosyaları 0x4000 hizalı (2026-10-15 kontrol) |
| P3 | AAB + Play App Signing, R8 küçültme | ✅ R8 + kaynak küçültme açık; release APK derlendi, JNI sınıfları korunuyor (dexdump), 16 KB zipalign OK · ⏳ cihazda deneme |
| P4 | **VpnService beyan formu**: VPN çekirdek işlev, trafik toplanmıyor/satılmıyor, kısa demo videosu | ✅ metin `docs/store/GOOGLE_PLAY.md`; video 👤 |
| P5 | **Veri güvenliği formu**: veri toplanmıyor/paylaşılmıyor; kamera yalnızca cihazda QR için | ✅ `docs/store/GOOGLE_PLAY.md` |
| P6 | Gizlilik politikası URL'si | ✅ metin (uygulama içi + `docs/legal/`) · 👤 yayınlama (U5) |
| P7 | İnceleme için erişim talimatı + demo sunucu profili | ✅ E10 davet akışı (talimat `docs/store/`) · ⏳ U7 inceleme sunucusu |
| P8 | Uygulama ikonu 512×512, öne çıkan görsel 1024×500, ekran görüntüleri | 🔧 |
| P9 | İçerik derecelendirme, hedef kitle (13+ önerilir) | ✅ cevaplar `docs/store/GOOGLE_PLAY.md` · 👤 formu doldur |

### App Store
| # | Gereksinim | Durum |
|---|---|---|
| I1 | Kurumsal hesap (Kılavuz 5.4) | 👤 U1–U3 |
| I2 | `PrivacyInfo.xcprivacy` (uygulama + eklenti; UserDefaults gerekçe kodu) | ✅ dosyalar · 👤 Xcode gizlilik raporuyla doğrula |
| I3 | Gizlilik etiketi: "Data Not Collected" | ✅ `docs/store/APP_STORE.md` |
| I4 | Şifreleme ihracat uyumu: standart şifreleme → `ITSAppUsesNonExemptEncryption = YES`, yıllık self-classification raporu (BIS) | ✅ plist · 👤 rapor |
| I5 | İnceleme notları + demo sunucu | ⏳ U7 |
| I6 | Gerçek cihazda test matrisi (TEST_PLAN iOS) | 👤 U8 |

## 3. Uygulama içi eksikler (benim tarafım)

| # | İş | Durum |
|---|---|---|
| E1 | Özgün uygulama ikonu (adaptive + monochrome) | ✅ (minSdk 26) · ⏳ 512 px mağaza ikonu |
| E2 | Release derlemesi: R8 + kaynak küçültme, cihazda doğrulama | ✅ derleme · ⏳ cihaz |
| E3 | Kullanılmayan root araçlarını (`libwg.so`, `libwg-quick.so`) APK'dan çıkar | ✅ |
| E4 | İngilizce dil desteği (cihaz diline göre) | ✅ JS + native QR ekranı + Android 13 uygulama dili; şekil testi |
| E5 | Hakkında + açık kaynak lisansları ekranı (lisans metinleriyle) | ✅ 23 bileşen, metinler `app/licenses/`, CI senkron kontrolü |
| E6 | BYO sunucu kurulum rehberi (uygulama içi, adım adım) | ✅ + tekrarlanabilir sunucu paketi (`scripts/package-server.sh`, SHA-256) |
| E7 | Gizlilik politikası (TR/EN) | ✅ uygulama içi + web kopyası (`scripts/gen-legal-md.js`) |
| E10 | **QR davet akışı**: sunucu tek kullanımlık davet QR'ı üretir, uygulama okutunca açık anahtarını kendisi kaydeder (cihaz başına SSH yok; mağaza incelemesi için de gerekli) | ✅ Android cihazda uçtan uca (A20, H7) · iOS kodu yazıldı, derlenmedi |
| E8 | Açık test maddeleri | ✅ A14, H3, H6 · ⚠️ A7/A8 kısmen (gerçek mobil veri testi VPS ister) · ⏳ A10, A15, A24 |
| E11 | Farklılaştırıcı özellikler: Güvenlik denetimi, Koruma geçmişi, Hızlı Ayarlar kutucuğu, Güvenilmeyen Wi-Fi uyarısı | ✅ Android cihazda (A21–A23) · A24 açık Wi-Fi'de denenecek · iOS'ta "desteklenmiyor" olarak raporlanır |
| E12 | Mağaza görselleri: 512 px ikon, 1024×500 tanıtım | ✅ `docs/store/assets/` · 👤 ekran görüntüleri inceleme sunucusuyla |
| E9 | iOS: AmneziaWG yok (v1'de yalnızca WireGuard + alternatif port) | bilinçli kapsam dışı |

## 4. Sürüm sırası
1. Kod eksikleri (E1–E7) → dahili test sürümü (Play "Internal testing")
2. U7 VPS + demo profil → A4/A7–A15 testleri herkese açık ağda
3. U1–U4 hesaplar → kapalı test → üretim
4. iOS: U8 → TestFlight → App Store

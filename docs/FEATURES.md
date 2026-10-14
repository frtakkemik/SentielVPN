# Sentinel'i farklı kılacak özellikler

Ana fikir: **"Bize güvenmek zorunda değilsin, kendin gör."** Rakipler "log tutmuyoruz" der, kullanıcı inanmak zorunda kalır. Sentinel her iddiasını uygulama içinde canlı ölçümle gösterir. Ölçemediği her şeye açıkça "doğrulanmadı" der.

Teknik sıralama ve kapsam: `docs/ROADMAP.md`.

## Şu an uygulamada olanlar
- **Dürüst bağlantı durumu:** düğmeye basmak "bağlı" demek değil. Durum "Bağlı ve doğrulandı" olması için sunucuyla gerçek el sıkışma ve tünel içi doğrulama gerekiyor.
- **Koruma ekranı:** son el sıkışma, ölçülen gecikme, gerçek trafik sayaçları, IPv6 ve DNS davranışı.
- **Özel anahtar telefondan çıkmıyor:** sunucuya sadece açık anahtar gidiyor.
- **Sahte veri yok:** sahte sunucu listesi, uydurma ping ya da "güvenlik skoru" yok.
- **İlk kullanımda dürüst gizlilik özeti:** VPN'in neyi koruyup neyi korumadığı Türkçe ve sade dille anlatılıyor.

## Sentinel'e özgü 10 fikir
Rakiplerde ya hiç olmayan ya da dağınık duran özellikler. "Kaliteli VPN" hissini bunlar yaratır.

1. **Bağlantı Doktoru:** "Bağlanamıyorum" diyen kullanıcıya tek tuşla otomatik teşhis. Uygulama sırasıyla şunlara bakar:
   - internet var mı,
   - sunucu adı çözülüyor mu,
   - bir giriş sayfası (captive portal: otel/kafe Wi-Fi'ı) önünü kesiyor mu,
   - UDP engellenmiş mi,
   - paket boyutu (MTU) sorunu var mı.

   Sonra Türkçe ve sade bir sonuç verir: "Bu ağ VPN'i engelliyor. Erişim engeli modunu açayım mı?" Destek yükünü en çok bu azaltır.
2. **"Sunucu benim hakkımda ne biliyor?" ekranı:** sunucunun o anda seninle ilgili tuttuğu her şey canlı olarak listelenir: açık anahtarın kısa parmak izi, tünel IP'n, son el sıkışma zamanı, kayıt tarihi. Altında **"Beni unut"** düğmesi bu kaydı ve anahtarı sunucudan tamamen siler. Gizlilik vaadini somut ve denetlenebilir hâle getirir, KVKK'ya da uygundur.
3. **Kendi sunucunu kur modu:** Sentinel hem bizim sunucularımızla hem de kullanıcının kendi sunucusuyla çalışır. Sunucu betikleri zaten açık kaynak. "Bize bile güvenmek zorunda değilsin" diyebilen tek ticari uygulama olabiliriz; teknik kullanıcı kitlesini çeker.
4. **Korunma geçmişi (sadece cihazda):** "Bu hafta zamanın %97'sinde korundun; dün 21:14'te 6 dakika korumasızdın." Tamamen ölçülmüş veriler, cihazdan dışarı çıkmaz, kapatılabilir. Kullanıcıya görünmeyen sızıntıları gösterir.
5. **Kullanım amacına göre kurulum:** ilk açılışta "Neden VPN kullanıyorsun?" sorusu:
   - halka açık Wi-Fi,
   - engellenmiş sitelere erişim,
   - yüksek gizlilik ihtiyacı (gazeteci, aktivist).

   Seçime göre kill switch, erişim engeli modu ve multihop gibi ayarlar otomatik açılır; her birinin neden açıldığı da anlatılır. Ayar menüsünde kaybolmak yok.
6. **Yerel ağ anahtarı:** VPN açıkken yazıcıya, Chromecast'e ya da akıllı TV'ye ulaşılamaması en sık şikâyetlerden biri. Tek anahtarla izin verilir, riski de açıkça yazılır.
7. **Uygulama kilidi ve acil silme:** ayarları değiştirmek ve VPN'i kapatmak için biyometrik kilit, böylece telefonu eline alan biri korumayı sessizce kapatamaz. İsteğe bağlı "tüm profilleri ve anahtarları hemen sil" seçeneği de risk altındaki kullanıcılar için.
8. **Basit mod:** tek büyük düğme, büyük yazı, sadece "Korunuyorsun / Korunmuyorsun". Yaşlı ya da teknolojiyle arası iyi olmayan kullanıcılar için.
9. **Doğrulanabilir sunucular:** sunucular diske hiçbir şey yazmadan, sadece RAM'de çalışır. İşletim sistemi imajı yeniden üretilebilir şekilde derlenir ve imzalanır, yayımlanan imajın hash'i uygulamada gösterilir. Mullvad'ın System Transparency yaklaşımı örnek alınır ([Mullvad stboot](https://mullvad.net/de/blog/diskless-infrastructure-beta-system-transparency-stboot), [System Transparency](https://listen.sigsum.org/posts/hold-on-to-your-hat-and-learn-system-transparency-in-five-minutes/)). Bu uzun vadeli bir hedef ve donanım tabanlı doğrulama olmadan kesin kanıt sayılmaz; uygulamada da öyle yazılmalı.
10. **Hesapsız ve kod ile kullanım:** e-posta yok; hesap numarası ya da önceden alınmış bir erişim kodu yeterli. Not: iOS'ta uygulama içi abonelik Apple'ın ödeme sistemi üzerinden de sunulmak zorunda; harici kod ancak buna ek olarak verilebilir ve mağaza kuralları başvuru öncesi yeniden kontrol edilmeli.

## Eklenecekler: kullanıcı dostu (1. öncelik, düşük maliyet)
| Özellik | Kullanıcıya etkisi |
|---|---|
| **QR ile sunucu ekleme** | JSON kopyala-yapıştır yerine kamerayla tek okutma. |
| **Hızlı ayarlar kutucuğu ve widget** (Android kutucuk, iOS Kontrol Merkezi) | Uygulamayı açmadan tek dokunuşla aç/kapa ve dürüst durum. |
| **Sade Türkçe bildirim** | "Korunuyorsun · 2 dk önce doğrulandı" ya da "Bağlantı koptu, trafiğin korunmuyor olabilir". |
| **Kill switch sihirbazı ve sızıntı alarmı** | Android'in "VPN olmadan bağlantıları engelle" ayarına adım adım götürür, açıldığını ölçerek doğrular. Tünel koparsa anında uyarır. |
| **"10 dakika duraklat"** | VPN'i kapatıp unutma sorununu çözer; süre bitince otomatik yeniden bağlanır. |
| **Güven raporu** | Bu oturumda neyin doğrulandığını tek ekranda gösterir, istenirse paylaşılabilir (gizli bilgiler çıkarılmış hâliyle). |

## Eklenecekler: güven ve Türkiye'ye özel (2. öncelik)
| Özellik | Neden önemli |
|---|---|
| **Erişim engeli modu** | Türkiye'de sosyal medya kısıtlamalarında VPN kullanımı katlanarak artıyor, büyük VPN'lerin bir kısmı da engellendi ([TechRadar](https://www.techradar.com/vpn/vpn-privacy-security/x-whatsapp-youtube-and-other-social-media-platforms-go-dark-in-turkey-and-vpn-usage-spikes), [TechRadar: Turkey VPN](https://www.techradar.com/vpn/best-turkey-vpn)). Düz WireGuard engellenince uygulama bunu fark edip trafiği normal web trafiğine benzeyen bir taşıyıcıya geçirir. Proton bunu "Stealth" ile yapıyor ([Proton](https://protonvpn.com/tr/blog/stealth-vpn-protocol)), Obscura ise HTTP/3'ü taklit eden QUIC tabanlı bir yöntem kullanıyor ([Obscura](https://obscura.net/blog/bootstrapping-trust)). |
| **Anahtar ve IP rotasyonu** | Cihaz anahtarını ve tünel IP'sini düzenli olarak değiştirerek uzun süreli izlenebilirliği azaltır ([IVPN'de var](https://ivpn.net/apps-android/)). |
| **Hesapsız kullanım** | E-posta istemeyen anonim hesap numarası (Mullvad modeli, [Mullvad](https://mullvad.net/en/why-mullvad-vpn)). Ödeme ile kullanım birbirine bağlanamaz. |
| **Sunucu şeffaflık sayfası** | Her sunucu için sağlayıcı, ülke, RAM'de mi çalışıyor, son denetim tarihi. |
| **Gerçek reklam/izleyici engelleme sayacı** | Sadece gerçekten engellenen alan adı sayısı, tahmin yok (Windscribe R.O.B.E.R.T. ve IVPN AntiTracker benzeri: [Windscribe](https://windscribe.com/features/robert)). |
| **Açık kaynak istemci ve bağımsız denetim** | Güvenin en güçlü kanıtı: kaynak kodu açık ve bağımsız bir firma tarafından denetlenmiş olması. |
| **Gizli uygulama simgesi** | Risk altındaki kullanıcılar için uygulamanın VPN olduğu ilk bakışta anlaşılmaz ([Windscribe](https://windscribe.com/blog/discreet-and-custom-app-icons/)). |

## Uzun vadeli farklılaştırıcılar (3. öncelik)
- **İki taraflı röle:** giriş ve çıkış sunucularını farklı şirketler işletir, böylece hiçbir taraf hem kimliği hem gidilen siteleri birlikte göremez. "Biz bile göremiyoruz" demenin teknik karşılığı bu ([Mullvad × Obscura](https://mullvad.net/en/blog/mullvad-partnered-with-obscura-vpn)).
- **Kuantuma dayanıklı tünel:** Mullvad tüm platformlarda sunuyor ([Mullvad](https://mullvad.net/en/why-mullvad-vpn)). Biz de kendi kriptomuzu yazmadan, denetlenmiş bir kütüphaneyle ekleriz.
- **Multihop:** trafiği farklı ülkelerdeki birden fazla sunucudan geçirir.
- **Trafik analizi koruması:** Mullvad'ın DAITA'sına benzer, sahte trafikle örüntüyü gizler. Bant genişliği ve pil maliyeti yüksek olduğu için şimdilik sadece araştırma aşamasında.

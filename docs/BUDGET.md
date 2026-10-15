# Bütçe tahmini (Ekim 2026)

> Rakamlar araştırma tarihindeki kaynaklardan alınmış **tahminlerdir**. Kur farkı, KDV ve fiyat güncellemeleri nedeniyle ödeme anında resmi sayfalardan teyit edilmeli. Yabancı ücretler orijinal para biriminde bırakıldı.

## Aşama 0: Lokal test (şimdi)
| Kalem | Maliyet |
|---|---|
| VMware + Ubuntu Server (lokal sanal makine) | **0 TL** |
| Mevcut Android telefon ve Mac | 0 TL |
| **Toplam** | **0 TL** |

## Aşama 1: Gerçek sunucuyla test (1–3 ay)
| Kalem | Maliyet | Not |
|---|---|---|
| 1 adet VPS (1–2 vCPU, 1–4 GB RAM) | ~€4–8 / ay (IPv4 dahil) | Hetzner 2026'da fiyatlarını iki kez artırdı ve bazı paketleri geçici olarak satıştan kaldırdı ([heise](https://heise.de/-11333037), [Northflank](https://northflank.com/blog/hetzner-cloud-server-price-increases)). DigitalOcean, Vultr ve OVH alternatif. |
| Alan adı | ~$10–20 / yıl | |
| **Toplam** | **≈ €10–25 / ay** | |

## Aşama 2: Mağazaya çıkış (MVP lansmanı)
| Kalem | Maliyet | Not |
|---|---|---|
| Limited şirket kuruluşu | ~30.500–39.500 TL (tek seferlik) | Noter, ticaret sicili, mali müşavir, e-imza ([Vergimerkezi](https://vergimerkezi.com.tr/2026-limited-sirket-kurma-maliyeti-kalem-kalem-analiz/), [Paraşüt](https://www.parasut.com/blog/limited-sirket-kurulus-maliyetleri)) |
| Şirket sermayesi | 50.000 TL | Gider değil, şirketin kendi parası. Ödeme koşulları için mali müşavire danış. |
| Mali müşavir | ~3.000–6.000 TL / ay | ([Faturaport](https://www.faturaport.com/blog/crm/2026-sirket-kurma-maliyetleri-nelerdir-sahis-limited-anonim-karsilastirmasi)) |
| Apple Developer Program (kurumsal hesap) | $99 / yıl | Apple VPN uygulamalarını yalnızca kurumsal hesaptan kabul ediyor. D-U-N-S numarası ücretsiz ama 30 güne kadar sürebiliyor ([Adalo](https://studio.adalo.com/blog/apple-developer-program-guide)). |
| Google Play geliştirici hesabı (kurumsal) | $25 (tek seferlik) | Google da VPN uygulamalarını yalnızca **kurumsal** hesaptan kabul ediyor; D-U-N-S gerekli ([Google](https://support.google.com/googleplay/android-developer/answer/13634885)) |
| Marka tescili (TÜRKPATENT, 1–2 sınıf) | ~10.000–20.000 TL | Başvuru ücreti, tescil harcı ve isteğe bağlı vekil ücreti. Kaynaklar arasında rakamlar tutarsız ([Kobitime](https://kobitime.com/marka-tescili-nasil-yapilir-2026/), [eleman.net](https://www.eleman.net/is-rehberi/maaslar-ve-ucretler/patent-ucretleri-2026-ne-kadar-h18087)). Resmi tarife: BİK/TÜRKPATENT 2026/1. |
| Hukuki görüş (BTK, 5651, KVKK) | **Teklif alınmalı** | `docs/LEGAL_NOTES.md`'deki soru listesiyle birkaç büroya danış. VPN işi için en kritik kalem budur. |
| 3–5 ülkede sunucu | ~€25–75 / ay | Avrupa'da genellikle 20 TB trafik paket fiyatına dahil. |
| Kurumsal e-posta ve web sitesi | ~$5–10 / ay | |
| Mağaza komisyonu | Gelirin %15'i | Yıllık geliri 1M $'ın altındaki geliştiriciler için App Store Small Business Program ([Apple](https://developer.apple.com/app-store/small-business-program/)); Google'da benzer bir oran var. |

**Aşama 2 ilk yıl kabaca:**
- **TL kalemleri:** kuruluş ~35.000 + müşavir ~54.000 (12 ay) + marka ~15.000 ≈ **105.000 TL**. Buna hukuki görüş ve 50.000 TL sermaye eklenir.
- **Döviz kalemleri:** Apple $99 + Google $25 + alan adı ve e-posta ~$100 + sunucular €300–900 ≈ **€550–1.150 / yıl**.

## Aşama 3: Güven ve büyüme
| Kalem | Maliyet | Not |
|---|---|---|
| Bağımsız güvenlik denetimi (uygulama + sunucu) | **Teklif alınmalı**; kapsama göre on binlerce dolara çıkabilir | Cure53 ve Securitum gibi firmalar fiyat yayımlamıyor. NordVPN'in denetimi 19 uzmanla onlarca iş günü sürdü ([NordVPN](https://nordvpn.com/nl/blog/assesment-security-cure53/)). Küçük kapsamla başlamak mümkün. |
| "Log tutmama" denetimi | Teklif alınmalı | Ayrı bir denetim türü. Örneğin Proton VPN'inkini Securitum yaptı ([Subger](https://subger.com/en/vpn)). |
| Sunucu ölçekleme | Kullanıcı sayısına göre | Kabaca birkaç yüz aktif kullanıcı başına bir orta boy sunucu; trafik arttıkça yeniden ölçülmeli. |
| Abonelik altyapısı | Başlangıçta ücretsiz katman | RevenueCat gibi servisler veya doğrudan mağaza API'leri. |
| Bug bounty ve destek | Değişken | |

## Özet
| Aşama | Gereken |
|---|---|
| Lokal test | 0 TL |
| Gerçek sunucu testi | €10–25 / ay |
| Mağazaya çıkış (ilk yıl) | ~105.000 TL + hukuk + €550–1.150; ayrıca 50.000 TL sermaye |
| Güven ve denetim | denetim teklifine bağlı, en büyük tek kalem |

Bu tabloya **dahil olmayanlar**: geliştirici maaşları, pazarlama, ofis, test için ek cihazlar (isteğe bağlı ~10.000–25.000 TL).

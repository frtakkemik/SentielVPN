# Budget estimate (October 2026)

> Figures are **estimates** taken from sources as of the research date. Because of exchange rates, VAT and price changes, confirm them on the official pages at the time of payment. Foreign fees are left in their original currency.

## Stage 0: Local testing (now)
| Item | Cost |
|---|---|
| VMware + Ubuntu Server (local virtual machine) | **0 TRY** |
| Existing Android phone and Mac | 0 TRY |
| **Total** | **0 TRY** |

## Stage 1: Testing with a real server (1–3 months)
| Item | Cost | Note |
|---|---|---|
| 1 VPS (1–2 vCPU, 1–4 GB RAM) | ~€4–8 / month (IPv4 included) | Hetzner raised prices twice in 2026 and temporarily pulled some plans from sale ([heise](https://heise.de/-11333037), [Northflank](https://northflank.com/blog/hetzner-cloud-server-price-increases)). DigitalOcean, Vultr and OVH are alternatives. |
| Domain name | ~$10–20 / year | |
| **Total** | **≈ €10–25 / month** | |

## Stage 2: Store launch (MVP)
| Item | Cost | Note |
|---|---|---|
| Limited company formation (Turkey) | ~30,500–39,500 TRY (one-off) | Notary, trade registry, accountant, e-signature ([Vergimerkezi](https://vergimerkezi.com.tr/2026-limited-sirket-kurma-maliyeti-kalem-kalem-analiz/), [Paraşüt](https://www.parasut.com/blog/limited-sirket-kurulus-maliyetleri)) |
| Share capital | 50,000 TRY | Not an expense; it is the company's own money. Ask the accountant about payment terms. |
| Accountant | ~3,000–6,000 TRY / month | ([Faturaport](https://www.faturaport.com/blog/crm/2026-sirket-kurma-maliyetleri-nelerdir-sahis-limited-anonim-karsilastirmasi)) |
| Apple Developer Program (organization account) | $99 / year | Apple accepts VPN apps only from organization accounts. A D-U-N-S number is free but can take up to 30 days ([Adalo](https://studio.adalo.com/blog/apple-developer-program-guide)). |
| Google Play developer account (organization) | $25 (one-off) | Google also accepts VPN apps only from **organization** accounts; D-U-N-S required ([Google](https://support.google.com/googleplay/android-developer/answer/13634885)) |
| Trademark registration (TÜRKPATENT, 1–2 classes) | ~10,000–20,000 TRY | Application fee, registration fee and optional attorney fee. Sources disagree on the figures ([Kobitime](https://kobitime.com/marka-tescili-nasil-yapilir-2026/), [eleman.net](https://www.eleman.net/is-rehberi/maaslar-ve-ucretler/patent-ucretleri-2026-ne-kadar-h18087)). Official tariff: TÜRKPATENT 2026/1. |
| Legal opinion (BTK, Law 5651, KVKK) | **Get quotes** | Consult several firms with the question list in `docs/LEGAL_NOTES.md`. This is the most critical item for a VPN business. |
| Servers in 3–5 countries | ~€25–75 / month | In Europe, 20 TB of traffic is usually included in the plan price. |
| Business e-mail and website | ~$5–10 / month | |
| Store commission | 15% of revenue | App Store Small Business Program for developers under $1M annual revenue ([Apple](https://developer.apple.com/app-store/small-business-program/)); Google has a similar rate. |

**Stage 2, first year, roughly:**
- **TRY items:** formation ~35,000 + accountant ~54,000 (12 months) + trademark ~15,000 ≈ **105,000 TRY**, plus the legal opinion and 50,000 TRY of share capital.
- **Foreign-currency items:** Apple $99 + Google $25 + domain and e-mail ~$100 + servers €300–900 ≈ **€550–1,150 / year**.

## Stage 3: Trust and growth
| Item | Cost | Note |
|---|---|---|
| Independent security audit (app + server) | **Get quotes**; can reach tens of thousands of dollars depending on scope | Firms like Cure53 and Securitum do not publish prices. NordVPN's audit took 19 specialists dozens of working days ([NordVPN](https://nordvpn.com/nl/blog/assesment-security-cure53/)). Starting with a small scope is possible. |
| "No-logs" audit | Get quotes | A separate audit type. For example, Proton VPN's was done by Securitum ([Subger](https://subger.com/en/vpn)). |
| Server scaling | Depends on user count | Roughly one mid-size server per few hundred active users; re-measure as traffic grows. |
| Subscription infrastructure | Free tier at first | Services like RevenueCat, or the store APIs directly. |
| Bug bounty and support | Variable | |

## Summary
| Stage | Needed |
|---|---|
| Local testing | 0 TRY |
| Real server testing | €10–25 / month |
| Store launch (first year) | ~105,000 TRY + legal + €550–1,150; plus 50,000 TRY share capital |
| Trust and audit | depends on audit quotes; the largest single item |

**Not included** in this table: developer salaries, marketing, office, extra test devices (optional, ~10,000–25,000 TRY).

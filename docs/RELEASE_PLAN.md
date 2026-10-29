# Release Plan — v1.0 (Google Play + App Store)

Decision (2026-10-15): **v1 = "bring your own server" (BYO)**. The app is free; no accounts, payments or backend. Users set up their own server with `server/setup-server.sh` and add it by QR. **v2 = service** (we run servers + subscription); a separate decision and work package.
Languages: Turkish + English (follows the device language). Company: none yet.

Status markers: ✅ done · 🔧 in progress in code · 👤 owner action · ⏳ waiting

## 1. Owner actions (cannot be solved in code)

| # | Task | Why | Note |
|---|---|---|---|
| U1 | 👤 **Form a company** (limited company recommended) | Apple and Google accept VPN apps only from organization accounts | Unclear whether a sole proprietorship counts as an "organization"; confirm with an accountant |
| U2 | 👤 Get a **D-U-N-S number** | For the Apple organization account and Google organization verification | Free; apply via Apple's D-U-N-S lookup page; takes a few days to a few weeks |
| U3 | 👤 **Apple Developer Program** (organization, USD 99/year) | App Store | Must be applied for by a legally authorized person |
| U4 | 👤 **Google Play Console** (organization, USD 25 one-off) + organization verification | Play | The 12 testers / 14 days closed-testing requirement for new personal accounts does not apply to organization accounts |
| U5 | 👤 **Domain + simple website** | Privacy policy URL, support e-mail and server setup guide are required | The texts under `docs/legal/` go there |
| U6 | 👤 **Legal opinion** (BTK / Law 5651, censorship circumvention feature) | Risk in Turkish stores; LEGAL_NOTES question 4 | Whether to enable blocking-resistant mode in the Turkish store build depends on this |
| U7 | 👤 **A public test VPS** (e.g. Hetzner, ~€5/month) | (a) a working demo server is required for store reviewers, (b) real A4 egress test, (c) real DPI test | Setup is done in code/scripts; the owner opens the account |
| U8 | 👤 iOS build and test on a **Mac + real iPhone** | iOS has never been built | `docs/IOS_SETUP.md` |
| U9 | 👤 Create and store the **upload key** (command below) | Play App Signing | The key never enters the repo |
| U10 | 👤 **Name check**: confirm "Sentinel VPN" is free in the stores and trademark registers (TÜRKPATENT, EUIPO, USPTO) | An app/trademark with the same name means rejection or legal risk | Rename if needed; in code: `app_name`, `appName` |
| U11 | 👤 **Project license decision** (closed / open source) | The server package will be distributed to everyone; users must be able to inspect a script they run as root | Open source increases trust; owner's decision |
| U12 | 👤 Fill in `app/src/config/release.ts` (publisher name, e-mail, privacy URL, download address) | In-app privacy policy and guide commands | `RELEASE=1 npx jest legal` fails until filled in |

Upload key (Windows, outside the repo):
```powershell
& "C:\Android\jdk17\bin\keytool.exe" -genkeypair -v -keystore C:\Android\keys\sentinel-upload.jks -alias sentinel-upload -keyalg RSA -keysize 4096 -validity 10000
```
Then put `SENTINEL_UPLOAD_STORE_FILE`, `SENTINEL_UPLOAD_STORE_PASSWORD`, `SENTINEL_UPLOAD_KEY_ALIAS`, `SENTINEL_UPLOAD_KEY_PASSWORD` in `%USERPROFILE%\.gradle\gradle.properties`.

## 2. Store requirements (code/docs side)

### Google Play
| # | Requirement | Status |
|---|---|---|
| P1 | Target API 35+ (we use 36) | ✅ |
| P2 | 16 KB page-aligned native libraries (Android 15+ devices) | ✅ all .so files 0x4000-aligned (checked 2026-10-15) |
| P3 | AAB + Play App Signing, R8 shrinking | ✅ R8 + resource shrinking on; release APK built, JNI classes kept (dexdump), 16 KB zipalign OK · ⏳ on-device trial |
| P4 | **VpnService declaration form**: VPN is core functionality, no traffic collected/sold, short demo video | ✅ text in `docs/store/GOOGLE_PLAY.md`; video 👤 |
| P5 | **Data safety form**: no data collected/shared; camera only for on-device QR | ✅ `docs/store/GOOGLE_PLAY.md` |
| P6 | Privacy policy URL | ✅ text (in-app + `docs/legal/`) · 👤 publishing (U5) |
| P7 | Access instructions for review + demo server profile | ✅ E10 invite flow (instructions in `docs/store/`) · ⏳ U7 review server |
| P8 | App icon 512×512, feature graphic 1024×500, screenshots | 🔧 |
| P9 | Content rating, target audience (13+ recommended) | ✅ answers in `docs/store/GOOGLE_PLAY.md` · 👤 fill in the form |

### App Store
| # | Requirement | Status |
|---|---|---|
| I1 | Organization account (Guideline 5.4) | 👤 U1–U3 |
| I2 | `PrivacyInfo.xcprivacy` (app + extension; UserDefaults reason code) | ✅ files · 👤 verify with the Xcode privacy report |
| I3 | Privacy label: "Data Not Collected" | ✅ `docs/store/APP_STORE.md` |
| I4 | Encryption export compliance: standard encryption → `ITSAppUsesNonExemptEncryption = YES`, annual self-classification report (BIS) | ✅ plist · 👤 report |
| I5 | Review notes + demo server | ⏳ U7 |
| I6 | Real-device test matrix (TEST_PLAN iOS) | 👤 U8 |

## 3. In-app gaps (code side)

| # | Task | Status |
|---|---|---|
| E1 | Original app icon (adaptive + monochrome) | ✅ (minSdk 26) · ⏳ 512 px store icon |
| E2 | Release build: R8 + resource shrinking, on-device verification | ✅ build · ⏳ device |
| E3 | Remove unused root tools (`libwg.so`, `libwg-quick.so`) from the APK | ✅ |
| E4 | English language support (follows the device language) | ✅ JS + native QR screen + Android 13 per-app language; shape test |
| E5 | About + open-source licenses screen (with license texts) | ✅ 23 components, texts in `app/licenses/`, CI sync check |
| E6 | BYO server setup guide (in-app, step by step) | ✅ + reproducible server package (`scripts/package-server.sh`, SHA-256) |
| E7 | Privacy policy (TR/EN) | ✅ in-app + web copy (`scripts/gen-legal-md.js`) |
| E10 | **QR invite flow**: the server generates a one-time invite QR; when the app scans it, it registers its own public key (no SSH per device; also needed for store review) | ✅ end to end on an Android device (A20, H7) · iOS code written, not built |
| E8 | Open test items | ✅ A14, H3, H6 · ⚠️ A7/A8 partial (a real mobile-data test needs a VPS) · ⏳ A10, A15, A24 |
| E11 | Differentiating features: Security audit, Protection history, Quick Settings tile, Untrusted Wi-Fi alert | ✅ on an Android device (A21–A23) · A24 to be tried on open Wi-Fi · reported as "not supported" on iOS |
| E12 | Store graphics: 512 px icon, 1024×500 feature graphic | ✅ `docs/store/assets/` · 👤 screenshots with the review server |
| E9 | iOS: no AmneziaWG (v1 is WireGuard + alternate port only) | deliberately out of scope |

## 4. Release order
1. Code gaps (E1–E7) → internal test build (Play "Internal testing")
2. U7 VPS + demo profile → A4/A7–A15 tests on a public network
3. U1–U4 accounts → closed testing → production
4. iOS: U8 → TestFlight → App Store

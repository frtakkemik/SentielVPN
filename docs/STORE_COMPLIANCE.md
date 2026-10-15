# Store Compliance Checklist

Re-check official policies right before submission — they change. Nothing here is legal advice.

## Google Play
- [ ] **Organization account**: Play requires VPN apps to be published from an Organization developer account (D-U-N-S) — https://support.google.com/googleplay/android-developer/answer/13634885
- [ ] **VpnService policy**: VPN must be the app's core functionality; apps using `VpnService` must complete the Play Console VPN declaration. Re-read the current "VpnService" section of the Play Developer Policy.
- [ ] **Data safety form**: declare no data collected/shared (true for this build: no analytics/crash SDKs). Re-verify against the final dependency list.
- [ ] **Prominent disclosure / consent**: the first-run privacy summary precedes the OS VPN consent dialog.
- [ ] **Target API level**: currently targetSdk 36 / compileSdk 37 (RN 0.87 template). Check Play's current minimum.
- [ ] **Foreground service types**: not used (VpnService is system-bound). If a foreground notification is added later, declare the correct type and justification.
- [ ] **Privacy policy URL** required; derive from `PRIVACY_MODEL.md`.
- [ ] Release signing: Play App Signing + separate upload key (never in repo).

## Apple App Store
- [ ] **Organization developer account**: Apple requires VPN apps to be offered by an organization (not an individual) — enroll the company.
- [ ] **Network Extension entitlement** (`packet-tunnel-provider`) enabled on the App ID for both app and extension.
- [ ] App Review guideline 5.4 (VPN apps): must use NEVPNManager APIs, must not sell/use/disclose data to third parties, must clearly state what data is collected in the app and listing. Re-read current text.
- [ ] **App Privacy (nutrition label)**: "Data Not Collected" if still true.
- [ ] Privacy manifest (`PrivacyInfo.xcprivacy`) updated for any required-reason APIs (UserDefaults is one).
- [ ] Review notes: provide a test server and provisioning steps so reviewers can connect; explain the manual provisioning model.

## Both
- [ ] No claims we cannot prove ("no-logs", "military-grade", "anonymous").
- [ ] Country availability: some stores/regions restrict VPN apps — see `LEGAL_NOTES.md`.
- [ ] THIRD_PARTY_NOTICES shipped in-app (Settings → licences) before release.

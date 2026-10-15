# Third-Party Notices

Direct dependencies that ship in the app. Transitive JS dependencies are listed in `app/package-lock.json`; generate a full inventory before release (`npx license-checker --production` or a CycloneDX SBOM — planned in M5).

| Component | Version | License | Used in | Source |
|---|---|---|---|---|
| WireGuard Tunnel Library for Android (`com.wireguard.android:tunnel`) | 1.0.20260102 | Apache-2.0 | Android app | https://git.zx2c4.com/wireguard-android (Maven Central, POM verified 2026-10-15) |
| wireguard-go (bundled inside the Android tunnel library as `libwg-go.so`) | as bundled | MIT | Android app | https://git.zx2c4.com/wireguard-go |
| androidx.annotation, androidx.collection (deps of the tunnel library) | 1.9.1, 1.5.0 | Apache-2.0 | Android app | AndroidX |
| WireGuardKit (`wireguard-apple`) | **to pin on first macOS build** | MIT | iOS extension | https://git.zx2c4.com/wireguard-apple |
| React Native | 0.87.1 | MIT | both | https://github.com/facebook/react-native |
| React | 19.2.3 | MIT | both | https://github.com/facebook/react |
| AndroidX CameraX (camera-camera2, camera-lifecycle, camera-view) | 1.6.2 | Apache-2.0 | Android (QR scanner) | https://developer.android.com/jetpack/androidx/releases/camera |
| ZXing core | 3.5.4 | Apache-2.0 | Android (QR decoding) | https://github.com/zxing/zxing |
| react-native-svg | 15.15.5 (exact) | MIT | both (icons, connect ring) | https://github.com/software-mansion/react-native-svg |
| react-native-safe-area-context | ^5.5.2 (see lockfile) | MIT | both | https://github.com/AppAndFlow/react-native-safe-area-context |
| Hermes | bundled with RN | MIT | both | https://github.com/facebook/hermes |

Test-only (not shipped): JUnit 4.13.2 (EPL-1.0), org.json 20251224 (Public Domain), Jest and React Native testing presets (MIT).

Server-side packages installed by `server/setup-server.sh` come from the distribution (wireguard-tools GPL-2.0, nftables GPL-2.0, unbound BSD-3-Clause, python3 PSF) and are not distributed by us.

## License texts
Full license texts must be bundled in the app (Settings → licences) before release. Apache-2.0 requires reproducing the NOTICE file of the WireGuard Android library if present.

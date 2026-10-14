# ADR 0003 — Private key storage

Date: 2026-10-15 · Status: accepted

## Android
wireguard-go needs the raw 32-byte X25519 private key, which Android Keystore cannot hold or use directly. We store the key encrypted with AES-256-GCM under a non-exportable Keystore key (`sentinel_wg_wrap_v1`), with the profile id as AAD (blobs cannot be swapped between profiles). Ciphertext lives in app-private SharedPreferences; all app data is excluded from cloud backup and device transfer (`dataExtractionRules`, `fullBackupContent`, `allowBackup=false`). Decrypted bytes are zeroed after building the `Key` object (the WireGuard `Key` class copies defensively).

Not used: `androidx.security:security-crypto` (EncryptedSharedPreferences) — deprecated by Google; a hand-rolled minimal wrapper over the platform Keystore is smaller and auditable. StrongBox is not requested (availability/perf varies); revisit after device testing.

## iOS
Generic-password Keychain item in a shared access group (`$(AppIdentifierPrefix)com.sentinelvpn.shared`), `kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly` (not synced, not restored to other devices, usable by on-demand tunnels after first unlock). The extension receives a **persistent reference** via `NETunnelProviderProtocol.passwordReference`; the key never goes into `providerConfiguration`.

## Residual risk
A compromised (rooted/jailbroken) device or a malicious process with the app's UID can obtain the key while it is in memory. Accepted; revocation is `sentinel-peer remove`.

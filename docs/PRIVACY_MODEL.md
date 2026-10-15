# Privacy Model

## What the app collects
Nothing is sent to us. No analytics, advertising, attribution or crash-reporting SDKs. The app talks only to (a) the WireGuard server configured by the user and (b) the in-tunnel probe on that server.

## Camera
The camera permission is requested only when the user taps "QR kodu okut". Frames are analysed in memory (CameraX + ZXing on Android, AVFoundation on iOS) and never stored or sent anywhere; only the decoded text (public provisioning data) is used.

## What is stored on the device
| Data | Where | Backup |
|---|---|---|
| Profile name, endpoint, server public key, addresses, DNS | Android SharedPreferences / iOS UserDefaults | Android: excluded. iOS: UserDefaults is included in device backups (public data only) |
| Client private key | Android: AES-256-GCM ciphertext, key in Android Keystore. iOS: Keychain, `AfterFirstUnlockThisDeviceOnly`, shared group | Never (Android excluded; iOS ThisDeviceOnly) |
| Privacy-summary accepted flag | same as profiles | as above |

## What the server operator can technically observe
- The client's public IP and port (WireGuard keeps the latest endpoint per peer in memory; `wg show` displays it).
- Time of last handshake and byte counters per peer (in memory).
- Destination IPs/ports of all tunnelled traffic and all DNS queries — technically observable by anyone with root on the server, even though nothing is configured to log them.
- Not visible: contents of HTTPS/TLS traffic.

## What the server setup retains
| Item | Retention |
|---|---|
| Peer registry `/etc/sentinel/peers.tsv`: public key, label, tunnel IPs, creation time | until `sentinel-peer remove` |
| systemd journal (sshd, kernel, service status) | RAM only (`Storage=volatile`), max 2 days, lost on reboot |
| DNS queries (unbound) | not logged (`log-queries: no`, `verbosity: 0`) |
| Firewall | no log rules |
| Probe service | logs nothing (`StandardOutput=null`) |
| Cloud provider | flow logs/billing metadata outside our control — check provider settings and document per region |

These are configuration intentions; they become claims only after the host verification in `TEST_PLAN.md` (section Server).

## User-facing disclosure
The first-run privacy summary (`src/screens/OnboardingScreen.tsx`, strings in `src/i18n/tr.ts`) states: what passes through the VPN, what the operator can see, what is retained, what a VPN does not protect against, and how to disconnect. It is shown before the first connection and is reachable from Settings.

## Not claimed
"No-logs" marketing claims, "military grade", anonymity, or protection against tracking/malware. A no-logs claim requires an independent audit (roadmap).

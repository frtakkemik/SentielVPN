# Features that set Sentinel apart

Core idea: **"You don't have to trust us — see for yourself."** Competitors say "we keep no logs" and users have to take their word for it. Sentinel backs every claim with a live measurement inside the app, and says plainly "not verified" about anything it cannot measure.

Technical order and scope: `docs/ROADMAP.md`.

## Already in the app
- **Honest connection state:** pressing the button does not mean "connected". The state only becomes "Connected and verified" after a real handshake with the server and an in-tunnel verification.
- **Protection screen:** last handshake, measured latency, real traffic counters, IPv6 and DNS behaviour.
- **The private key never leaves the phone:** only the public key is sent to the server.
- **No fake data:** no fake server list, made-up ping or "security score".
- **Honest privacy summary on first use:** what the VPN does and does not protect, explained in plain language.

## 10 ideas unique to Sentinel
Features competitors either lack or offer only piecemeal. These are what create the feeling of a "quality VPN".

1. **Connection Doctor:** one-tap automatic diagnosis for a user who says "I can't connect". The app checks, in order:
   - is there internet,
   - does the server name resolve,
   - is a sign-in page (captive portal: hotel/café Wi-Fi) in the way,
   - is UDP blocked,
   - is there a packet size (MTU) problem.

   It then gives a plain-language result: "This network is blocking the VPN. Turn on blocking-resistant mode?" This cuts support load more than anything else.
2. **"What does the server know about me?" screen:** lists live everything the server currently holds about you: a short fingerprint of your public key, your tunnel IP, the last handshake time, the registration date. Below it, a **"Forget me"** button deletes that record and the key from the server entirely. It makes the privacy promise concrete and auditable, and fits KVKK (Turkish data protection law).
3. **Bring-your-own-server mode:** Sentinel works both with our servers and with the user's own server. The server scripts are already open source. We could be the only commercial app able to say "you don't even have to trust us"; it attracts technical users.
4. **Protection history (on device only):** "You were protected 97% of the time this week; yesterday at 21:14 you were unprotected for 6 minutes." Fully measured data that never leaves the device and can be turned off. It reveals leaks the user cannot otherwise see.
5. **Setup by use case:** on first launch, "Why do you use a VPN?":
   - public Wi-Fi,
   - access to blocked sites,
   - high privacy needs (journalist, activist).

   Based on the choice, settings such as the kill switch, blocking-resistant mode and multihop are turned on automatically, with an explanation of why each was enabled. No getting lost in settings menus.
6. **Local network toggle:** not being able to reach the printer, Chromecast or smart TV while the VPN is on is one of the most common complaints. One toggle allows it, with the risk stated clearly.
7. **App lock and emergency wipe:** a biometric lock for changing settings and turning the VPN off, so someone who picks up the phone cannot silently disable protection. Plus an optional "delete all profiles and keys now" for users at risk.
8. **Simple mode:** one big button, large text, only "You are protected / You are not protected". For older or less tech-savvy users.
9. **Verifiable servers:** servers run from RAM only, writing nothing to disk. The OS image is built reproducibly and signed, and the hash of the published image is shown in the app. Modelled on Mullvad's System Transparency approach ([Mullvad stboot](https://mullvad.net/de/blog/diskless-infrastructure-beta-system-transparency-stboot), [System Transparency](https://listen.sigsum.org/posts/hold-on-to-your-hat-and-learn-system-transparency-in-five-minutes/)). This is a long-term goal and is not conclusive proof without hardware-based attestation; the app must say so too.
10. **Account-free use with codes:** no e-mail; an account number or a pre-purchased access code is enough. Note: on iOS, in-app subscriptions must also be offered through Apple's payment system; an external code can only be offered in addition, and store rules must be rechecked before submission.

## To add: user-friendly (priority 1, low cost)
| Feature | Effect for the user |
|---|---|
| **Add a server by QR** | One camera scan instead of copy-pasting JSON. |
| **Quick Settings tile and widget** (Android tile, iOS Control Center) | One-tap on/off and honest status without opening the app. |
| **Plain-language notification** | "You are protected · verified 2 min ago" or "Connection lost, your traffic may not be protected". |
| **Kill-switch wizard and leak alarm** | Guides the user step by step to Android's "Block connections without VPN" setting and verifies by measurement that it is on. Warns immediately if the tunnel drops. |
| **"Pause for 10 minutes"** | Solves turning the VPN off and forgetting it; reconnects automatically when the time is up. |
| **Trust report** | Shows on one screen what was verified in this session, shareable on request (with secrets removed). |

## To add: trust and Turkey-specific (priority 2)
| Feature | Why it matters |
|---|---|
| **Blocking-resistant mode** | VPN use in Turkey surges during social media restrictions, and some major VPNs have been blocked ([TechRadar](https://www.techradar.com/vpn/vpn-privacy-security/x-whatsapp-youtube-and-other-social-media-platforms-go-dark-in-turkey-and-vpn-usage-spikes), [TechRadar: Turkey VPN](https://www.techradar.com/vpn/best-turkey-vpn)). When plain WireGuard is blocked, the app notices and switches to a transport that looks like normal web traffic. Proton does this with "Stealth" ([Proton](https://protonvpn.com/tr/blog/stealth-vpn-protocol)); Obscura uses a QUIC-based method that mimics HTTP/3 ([Obscura](https://obscura.net/blog/bootstrapping-trust)). |
| **Key and IP rotation** | Reduces long-term trackability by regularly changing the device key and tunnel IP ([IVPN has it](https://ivpn.net/apps-android/)). |
| **Account-free use** | An anonymous account number with no e-mail (Mullvad model, [Mullvad](https://mullvad.net/en/why-mullvad-vpn)). Payment and usage cannot be linked. |
| **Server transparency page** | For each server: provider, country, whether it runs from RAM, last audit date. |
| **Real ad/tracker blocking counter** | Only the number of domains actually blocked, no estimates (similar to Windscribe R.O.B.E.R.T. and IVPN AntiTracker: [Windscribe](https://windscribe.com/features/robert)). |
| **Open-source client and independent audit** | The strongest proof of trust: open source code, audited by an independent firm. |
| **Discreet app icon** | For users at risk, the app is not recognisable as a VPN at first glance ([Windscribe](https://windscribe.com/blog/discreet-and-custom-app-icons/)). |

## Long-term differentiators (priority 3)
- **Two-party relay:** entry and exit servers are run by different companies, so no single party can see both identity and destinations together. This is the technical meaning of "even we can't see it" ([Mullvad × Obscura](https://mullvad.net/en/blog/mullvad-partnered-with-obscura-vpn)).
- **Quantum-resistant tunnel:** Mullvad offers it on all platforms ([Mullvad](https://mullvad.net/en/why-mullvad-vpn)). We add it with an audited library, without writing our own crypto.
- **Multihop:** routes traffic through several servers in different countries.
- **Traffic-analysis protection:** similar to Mullvad's DAITA, hides patterns with cover traffic. Research only for now because of the high bandwidth and battery cost.

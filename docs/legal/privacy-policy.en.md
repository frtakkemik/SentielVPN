<!-- Generated from app/src/legal/privacyPolicy.ts by scripts/gen-legal-md.js. Do not edit. -->
# Sentinel VPN — Privacy Policy

Effective date: 2026-10-15

## Summary

Sentinel VPN does not collect personal data. There are no accounts. The app contains no advertising, analytics or crash-reporting SDK, and no usage data is sent to us.

In this version you set up and run the VPN server yourself; we (the app developer) have no access to your server or your traffic.

## What is stored on your device

Server profiles: server address, the server’s and your device’s public keys, tunnel addresses and connection preferences.

Your device’s private key is generated on the device, stored encrypted with the Android Keystore or the iOS Keychain, and never leaves the device. This data is excluded from system backups.

Protection history: when the tunnel opened and closed, why, and which connection method was used. It never contains addresses you visit, is deleted after 7 days, and can be turned off or deleted in Settings.

Deleting a profile or uninstalling the app removes this data from the device.

## Camera

The camera opens only when you tap "Scan QR code", to read the QR code with your server details. Images are processed on the device; they are not stored or sent anywhere.

## Notifications and network information

If you turn on the "Untrusted Wi-Fi alert", the app reads only the encryption type of the Wi-Fi network you join (not its name, not your location) and, when needed, shows a notification on your device. The security audit likewise reads only the device’s own settings. None of this leaves the device.

## Your internet traffic

While connected, your traffic travels through an encrypted WireGuard tunnel (or AmneziaWG in blocking-resistant mode) to the server you configured.

Whoever runs that server can technically see which addresses your traffic goes to (not the content of HTTPS). Sentinel’s server setup scripts configure it to keep no traffic or DNS query logs and to keep system logs in memory only; WireGuard keeps the connected device’s last IP address in memory.

To verify that the connection really goes through the tunnel, the app connects from inside the tunnel to the check point on your own server. This request never reaches us.

When you add a server with an invite QR code, the app sends only your device’s public key and the one-time invite code, over an encrypted connection, to that server. The private key is never sent.

## Third parties

The app does not share or sell your data to anyone. The store you downloaded it from (Google Play, App Store) and your operating system may process data under their own policies.

## Children

The app is not directed at children under 13.

## Changes and contact

If this policy changes, we publish the new version with its date in the app and on our website.

# Operations Runbook (single test server)

> Never run these against production automatically. Read each script before running it.

## 1. Host
- Ubuntu 24.04 LTS (Debian 12 should work; untested), 1 vCPU / 1 GB is enough for testing.
- A provider whose terms allow VPN egress. Check its logging (VPC flow logs) and disable what you can; record what remains in `PRIVACY_MODEL.md`.
- Create a non-root sudo user, SSH keys only:
  ```bash
  sudo sed -i 's/^#\?PasswordAuthentication .*/PasswordAuthentication no/; s/^#\?PermitRootLogin .*/PermitRootLogin no/' /etc/ssh/sshd_config && sudo systemctl reload ssh
  ```
  (Keep your current session open and test a new login before closing it.)

## 2. Install
```bash
git clone <this repo> sentinel && cd sentinel/server
sudo PUBLIC_ENDPOINT=vpn.example.net ./setup-server.sh            # interface IP is public
sudo PUBLIC_ENDPOINT=vpn.example.net PUBLIC_IPV4=203.0.113.10 ./setup-server.sh   # behind 1:1 NAT
```
Optional: `WAN_IF`, `WG_PORT` (51820), `SSH_PORT` (22), `ENABLE_IPV6=auto|0|1`, `MTU` (1280), `ALT_PORTS` (default `443`, redirected to the WireGuard port), `AWG_ENABLE=1|0` and `AWG_PORT` (51821) for the AmneziaWG blocking-resistant transport. With AWG enabled the script builds pinned `amneziawg-go`/`amneziawg-tools` from source (Go toolchain checksum-verified), generates obfuscation parameters once into `/etc/sentinel/awg.env` and starts `awg-quick@awg0`.

The script:
1. writes `/etc/sentinel/server.env` (no secrets),
2. installs wireguard-tools, nftables, unbound, python3, unattended-upgrades,
3. enables IPv4 forwarding (IPv6 forwarding only with IPv6 egress),
4. generates `/etc/wireguard/wg0.key` (0600) once — never regenerated,
5. configures unbound on 10.66.66.1 without query logging,
6. makes journald RAM-only (2 days),
7. validates the nftables ruleset, saves the old one to `/root/nftables.before-sentinel.*.nft`, applies the new one, and **rolls back automatically after 60 s unless you type `yes`** (open a second SSH session to check first),
8. starts `wg-quick@wg0`, `unbound`, `sentinel-probe`.

Refuses to run if `ufw` is active (two firewall managers fighting is an outage waiting to happen).

Preflight also stops if: firewalld is active; Docker/libvirt/LXD rules exist (the ruleset starts with `flush ruleset` and would delete them — override with `ACCEPT_FIREWALL_RESET=1`); the kernel lacks the WireGuard module; the WireGuard port is taken; another DNS server listens on all interfaces port 53.

Use a dedicated Ubuntu/Debian host. Debian derivatives (Parrot, Kali, Mint) are refused unless `ALLOW_UNTESTED_OS=1`; they are not recommended — desktop/pentest distributions carry many extra services, and the script changes host-wide firewall, forwarding and logging. `VOLATILE_JOURNAL=0` keeps the host's journald settings.

## 3. Add a device
In the app: Sunucular → name → Devam → copy the public key. On the server:
```bash
sudo sentinel-peer add <CLIENT_PUBLIC_KEY> pixel8-firat
```
The command draws a QR code in the terminal (via `qrencode`); scan it in the app (step 3 → "QR kodu okut"), or paste the printed single-line JSON. Re-print later with `sentinel-peer show <KEY>`.

When the server gains a transport (e.g. AmneziaWG enabled later), run `sentinel-peer add <KEY> <label>` again for existing devices (it also registers them on `awg0`; `show` does not), then in the app use the server card's **Güncelle** button and scan the new QR. The device key does not change.

### Easier: invite a phone (no SSH per device)
```bash
sudo sentinel-peer invite pixel8-firat        # one-time QR, valid 24 h (or: ... pixel8-firat 2  → 2 h)
sudo sentinel-peer invites                    # open invites
sudo sentinel-peer uninvite <id>              # cancel one
```
In the app: Servers → Add server → **Scan invite QR code**. The phone generates its key, sends only the public key to the enrollment service (TCP `ENROLL_PORT`, default 443, TLS pinned to the key in the QR) and gets its profile back. Treat an unused invite like a password. Enrollment needs `ENROLL_ENABLE=1` (default) in `setup-server.sh`; the certificate is regenerated only if `PUBLIC_ENDPOINT` changes (open invites then become invalid, enrolled devices are unaffected).

## 4. Revoke / list
```bash
sudo sentinel-peer remove <CLIENT_PUBLIC_KEY>     # immediate; handshakes stop
sudo sentinel-peer list                           # label, IP, last handshake
```

## 5. Health checks
```bash
sudo wg show wg0                         # peers, endpoints (RAM only), handshakes
sudo awg show awg0                       # same for the AmneziaWG transport
systemctl status wg-quick@wg0 awg-quick@awg0 unbound sentinel-probe
sudo nft list ruleset | head -50
```

## 6. Recovery
| Situation | Action |
|---|---|
| Locked out after firewall change | Wait 60 s (auto rollback). Otherwise provider console: `nft flush ruleset` |
| Restore previous firewall | `sudo nft -f /root/nftables.before-sentinel.<ts>.nft` |
| wg0 will not start | `journalctl -u wg-quick@wg0 -b`; check `/etc/wireguard/wg0.conf` syntax |
| Server key compromised | Generate new key (move old `wg0.key` away, re-run setup), then every device must re-import provisioning (`sentinel-peer show`) |
| Device lost | `sentinel-peer remove <key>` |

## 7. Updates
`unattended-upgrades` installs security updates. Reboot for kernel updates during a maintenance window; clients reconnect automatically (persistent keepalive 25 s).

## 8. Abuse handling
Exit traffic appears to come from the server IP. Keep an abuse contact on the provider account, respond to complaints by revoking the peer if needed. Outbound SMTP (25) is blocked by default. Do not start collecting traffic logs to answer complaints without updating the privacy model and the user-facing disclosure first.

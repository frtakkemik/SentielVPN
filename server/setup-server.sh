#!/usr/bin/env bash
# Sentinel VPN — single test server setup (Ubuntu 24.04 LTS / Debian 12).
#
# Idempotent: safe to re-run. It never deletes existing peers or keys.
# It DOES replace the firewall ruleset, so it applies it with an automatic
# rollback: if you do not confirm within 60 seconds (e.g. because SSH was cut),
# the previous ruleset is restored.
#
# Usage (as root):
#   PUBLIC_ENDPOINT=vpn.example.net PUBLIC_IPV4=203.0.113.10 ./setup-server.sh
# Optional: WAN_IF=eth0 WG_PORT=51820 SSH_PORT=22 ENABLE_IPV6=auto|0|1 PROBE_PORT=8787 MTU=1280
#           ALT_PORTS="443" (space-separated extra UDP ports for WireGuard; "" disables)
#           VOLATILE_JOURNAL=1|0 (0 keeps the host's existing journald settings)
#           ENROLL_ENABLE=1|0 ENROLL_PORT=443 (TCP; one-time invite enrollment, see sentinel-peer invite)
# Debian derivatives (Parrot, Kali, Mint…) need ALLOW_UNTESTED_OS=1 — see docs/OPERATIONS.md.
set -euo pipefail

die() { echo "ERROR: $*" >&2; exit 1; }
info() { echo "==> $*"; }
warn() { echo "WARNING: $*" >&2; }

[[ $EUID -eq 0 ]] || die "run as root"
. /etc/os-release
if [[ "${ID}" == "ubuntu" || "${ID}" == "debian" ]]; then
  :
elif [[ " ${ID_LIKE:-} " == *" debian "* && "${ALLOW_UNTESTED_OS:-0}" == 1 ]]; then
  warn "${PRETTY_NAME:-$ID} is a Debian derivative this script has not been tested on."
  warn "It will replace the host firewall, enable IP forwarding and install unbound."
else
  die "tested on Ubuntu 24.04 / Debian 12 only (found ${ID}). Debian derivatives: set ALLOW_UNTESTED_OS=1 after reading docs/OPERATIONS.md"
fi

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
CONF_DIR=/etc/sentinel
ENV_FILE=$CONF_DIR/server.env

# ---------- configuration (persisted so sentinel-peer can read it) ----------
CONFIG_VARS=(WAN_IF WG_PORT SSH_PORT PROBE_PORT MTU ENABLE_IPV6 PUBLIC_ENDPOINT PUBLIC_IPV4 PUBLIC_IPV6 ALT_PORTS AWG_ENABLE AWG_PORT ENROLL_ENABLE ENROLL_PORT)
if [[ -f $ENV_FILE ]]; then
  info "loading existing $ENV_FILE (variables set on the command line take precedence)"
  # Remember what the caller passed so the saved file cannot silently override it
  # (e.g. a new SSH_PORT that the firewall must allow).
  declare -A CALLER=()
  for v in "${CONFIG_VARS[@]}"; do [[ -n ${!v+x} ]] && CALLER[$v]=${!v}; done
  # shellcheck disable=SC1090
  set -a; . "$ENV_FILE"; set +a
  for v in "${!CALLER[@]}"; do printf -v "$v" '%s' "${CALLER[$v]}"; done
fi

WAN_IF=${WAN_IF:-$(ip -4 route show default | awk '{print $5; exit}')}
WG_PORT=${WG_PORT:-51820}
SSH_PORT=${SSH_PORT:-22}
PROBE_PORT=${PROBE_PORT:-8787}
MTU=${MTU:-1280}
ENABLE_IPV6=${ENABLE_IPV6:-auto}
PUBLIC_ENDPOINT=${PUBLIC_ENDPOINT:-}
PUBLIC_IPV4=${PUBLIC_IPV4:-}
PUBLIC_IPV6=${PUBLIC_IPV6:-}
# Extra UDP ports redirected to WireGuard for port-filtered networks ("" disables).
ALT_PORTS=${ALT_PORTS-443}

# Fixed tunnel addressing for format v1 (documented in server/README.md).
WG_IF=wg0
WG_NET4=10.66.66.0/24
WG_GW4=10.66.66.1
WG_NET6=fd66:66:66::/64
WG_GW6=fd66:66:66::1

# AmneziaWG (obfuscated WireGuard, ADR 0004): separate interface, port and subnet,
# same server key. AWG_ENABLE=0 disables it.
AWG_ENABLE=${AWG_ENABLE:-1}
AWG_PORT=${AWG_PORT:-51821}
AWG_IF=awg0
AWG_NET4=10.66.67.0/24
AWG_GW4=10.66.67.1
AWG_NET6=fd66:66:67::/64
AWG_GW6=fd66:66:67::1
AWG_ENV=/etc/sentinel/awg.env

# Invite enrollment (TLS on TCP, pinned by the app): phones register their own public key
# with a one-time invite instead of an SSH session per device. ENROLL_ENABLE=0 disables it.
ENROLL_ENABLE=${ENROLL_ENABLE:-1}
ENROLL_PORT=${ENROLL_PORT:-443}

[[ -n $WAN_IF ]] || die "could not detect WAN interface; set WAN_IF"
ip link show "$WAN_IF" >/dev/null 2>&1 || die "WAN_IF=$WAN_IF does not exist"
[[ -n $PUBLIC_ENDPOINT ]] || die "set PUBLIC_ENDPOINT (DNS name or public IP clients connect to)"
[[ $WG_PORT =~ ^[0-9]+$ && $SSH_PORT =~ ^[0-9]+$ && $PROBE_PORT =~ ^[0-9]+$ ]] || die "ports must be numeric"
(( MTU >= 1280 && MTU <= 1420 )) || die "MTU must be 1280..1420"
for p in $ALT_PORTS; do
  [[ $p =~ ^[0-9]+$ ]] && (( p >= 1 && p <= 65535 && p != WG_PORT && p != SSH_PORT )) ||
    die "invalid ALT_PORTS entry: $p"
done
(( $(wc -w <<<"$ALT_PORTS") <= 3 )) || die "at most 3 ALT_PORTS"
[[ $ENROLL_PORT =~ ^[0-9]+$ ]] && (( ENROLL_PORT >= 1 && ENROLL_PORT <= 65535 && ENROLL_PORT != SSH_PORT )) ||
  die "invalid ENROLL_PORT"

if [[ -z $PUBLIC_IPV4 ]]; then
  # Never ask a third-party "what is my IP" service; use the interface address if it is public.
  cand=$(ip -4 -o addr show dev "$WAN_IF" scope global | awk '{print $4}' | cut -d/ -f1 | head -1)
  if [[ -n $cand && ! $cand =~ ^(10\.|192\.168\.|172\.(1[6-9]|2[0-9]|3[01])\.|100\.(6[4-9]|[7-9][0-9]|1[01][0-9]|12[0-7])\.) ]]; then
    PUBLIC_IPV4=$cand
  else
    die "WAN address is private/NATed; set PUBLIC_IPV4 explicitly"
  fi
fi

if [[ $ENABLE_IPV6 == auto ]]; then
  if ip -6 -o addr show dev "$WAN_IF" scope global | grep -q inet6 && ip -6 route show default | grep -q .; then
    ENABLE_IPV6=1
  else
    ENABLE_IPV6=0
  fi
fi
if [[ $ENABLE_IPV6 == 1 && -z $PUBLIC_IPV6 ]]; then
  PUBLIC_IPV6=$(ip -6 -o addr show dev "$WAN_IF" scope global | awk '{print $4}' | cut -d/ -f1 | head -1)
fi

install -d -m 0755 $CONF_DIR
umask 077
cat > "$ENV_FILE" <<EOF
WAN_IF=$WAN_IF
WG_PORT=$WG_PORT
SSH_PORT=$SSH_PORT
PROBE_PORT=$PROBE_PORT
MTU=$MTU
ENABLE_IPV6=$ENABLE_IPV6
PUBLIC_ENDPOINT=$PUBLIC_ENDPOINT
PUBLIC_IPV4=$PUBLIC_IPV4
PUBLIC_IPV6=$PUBLIC_IPV6
ALT_PORTS="$ALT_PORTS"
AWG_ENABLE=$AWG_ENABLE
AWG_PORT=$AWG_PORT
ENROLL_ENABLE=$ENROLL_ENABLE
ENROLL_PORT=$ENROLL_PORT
EOF
chmod 0644 "$ENV_FILE"   # contains no secrets; read by the probe service
umask 022

info "WAN=$WAN_IF endpoint=$PUBLIC_ENDPOINT:$WG_PORT ipv4=$PUBLIC_IPV4 ipv6=$ENABLE_IPV6 ssh=$SSH_PORT"

# ---------- preflight (matters most on desktop/multi-purpose hosts) ----------
if command -v ufw >/dev/null && ufw status | grep -q "Status: active"; then
  die "ufw is active. Disable it (ufw disable) so the nftables ruleset below is the only firewall."
fi
if command -v firewall-cmd >/dev/null && systemctl is-active --quiet firewalld; then
  die "firewalld is active. Stop/disable it so the nftables ruleset below is the only firewall."
fi
# The ruleset below starts with 'flush ruleset', which would also delete the rules
# Docker/libvirt/LXD rely on for container networking.
if { command -v docker >/dev/null && systemctl is-active --quiet docker; } ||
   nft list tables 2>/dev/null | grep -qiE 'docker|libvirt|lxd|incus'; then
  [[ ${ACCEPT_FIREWALL_RESET:-0} == 1 ]] ||
    die "Docker/libvirt/LXD firewall rules found; this script would delete them. Stop those services or set ACCEPT_FIREWALL_RESET=1 if you accept that."
fi
existing_rules=$(nft list ruleset 2>/dev/null | grep -c . || true)
(( existing_rules == 0 )) || warn "existing firewall ruleset ($existing_rules lines) will be replaced; a backup is saved before applying."
modprobe wireguard 2>/dev/null || die "kernel has no WireGuard module (Linux >= 5.6 with CONFIG_WIREGUARD required)"
if ss -H -lun "sport = :$WG_PORT" | grep -q .; then
  [[ -f /etc/wireguard/wg0.conf ]] || die "UDP port $WG_PORT is already in use by another program"
fi
if [[ $ENROLL_ENABLE == 1 ]]; then
  # A listener is fine only if it is our own enrollment service (re-run).
  own_pid=$(systemctl show -p MainPID --value sentinel-enroll 2>/dev/null || echo 0)
  if ss -H -ltnp "sport = :$ENROLL_PORT" | grep -v "pid=$own_pid," | grep -q .; then
    die "TCP port $ENROLL_PORT is in use by another program; set ENROLL_PORT or ENROLL_ENABLE=0"
  fi
fi
# unbound must bind 10.66.66.1:53; a resolver bound to the wildcard address blocks that.
# Loopback-only resolvers (systemd-resolved 127.0.0.53, dnsmasq on 127.0.0.1) are fine.
if ss -H -lnp "sport = :53" | awk '{print $4, $NF}' | grep -E '^(0\.0\.0\.0|\*|\[::\]):53 ' | grep -qv unbound; then
  die "another DNS server listens on all interfaces port 53: $(ss -H -lnp 'sport = :53' | awk '{print $NF}' | sort -u | tr '\n' ' ')"
fi

# ---------- packages ----------
info "installing packages"
export DEBIAN_FRONTEND=noninteractive
apt-get update -qq
PKGS=(wireguard-tools nftables unbound python3 qrencode openssl)
# unattended-upgrades is configured for Ubuntu/Debian origins; derivatives use their own updater.
[[ ${ID} == ubuntu || ${ID} == debian ]] && PKGS+=(unattended-upgrades)
apt-get install -y -qq "${PKGS[@]}" >/dev/null

# ---------- kernel forwarding ----------
cat > /etc/sysctl.d/90-sentinel.conf <<EOF
net.ipv4.ip_forward = 1
net.ipv6.conf.all.forwarding = $ENABLE_IPV6
EOF
sysctl -q --system

# ---------- WireGuard ----------
install -d -m 0700 /etc/wireguard
if [[ ! -f /etc/wireguard/$WG_IF.key ]]; then
  info "generating server key"
  (umask 077; wg genkey > /etc/wireguard/$WG_IF.key)
fi
wg pubkey < /etc/wireguard/$WG_IF.key > /etc/wireguard/$WG_IF.pub
chmod 0644 /etc/wireguard/$WG_IF.pub

ADDR="$WG_GW4/24"
[[ $ENABLE_IPV6 == 1 ]] && ADDR="$ADDR, $WG_GW6/64"

if [[ ! -f /etc/wireguard/$WG_IF.conf ]]; then
  info "writing /etc/wireguard/$WG_IF.conf"
  (umask 077; cat > /etc/wireguard/$WG_IF.conf <<EOF
# Managed by Sentinel. Peers are added/removed with sentinel-peer (wg set + wg-quick save).
[Interface]
Address = $ADDR
ListenPort = $WG_PORT
MTU = $MTU
PostUp = wg set %i private-key /etc/wireguard/%i.key
EOF
)
else
  info "$WG_IF.conf exists; keeping peers, updating interface addressing"
  # wg-quick save writes one "Address =" line per address; collapse them into a single
  # line right after [Interface] so re-runs never add an address twice.
  sed -i "/^Address = /d; s|^ListenPort = .*|ListenPort = $WG_PORT|; s|^MTU = .*|MTU = $MTU|" /etc/wireguard/$WG_IF.conf
  sed -i "0,/^\[Interface\]/s||[Interface]\nAddress = $ADDR|" /etc/wireguard/$WG_IF.conf
fi
install -d -m 0700 $CONF_DIR/peers
[[ -f $CONF_DIR/peers.tsv ]] || (umask 077; printf 'public_key\tlabel\tipv4\tipv6\tcreated_utc\n' > $CONF_DIR/peers.tsv)

# ---------- AmneziaWG (optional, ADR 0004) ----------
if [[ $AWG_ENABLE == 1 ]]; then
  bash "$SCRIPT_DIR/install-amneziawg.sh"
  if [[ ! -f $AWG_ENV ]]; then
    info "generating AmneziaWG obfuscation parameters (once; changing them breaks existing clients)"
    # Not secrets: they shape packet sizes/headers, the tunnel crypto is unchanged.
    python3 - > "$AWG_ENV" <<'PY'
import secrets
r = secrets.SystemRandom()
s1 = r.randint(15, 150)
s2 = r.randint(15, 150)
while s1 + 56 == s2:            # AWG rule: init+padding must not equal response size
    s2 = r.randint(15, 150)
s3, s4 = r.randint(15, 64), r.randint(0, 32)
# Four disjoint header ranges far away from WireGuard's 1..4.
cuts = sorted(r.sample(range(100_000_000, 4_000_000_000, 1_000), 8))
h = [f"{cuts[i]}-{cuts[i + 1] - 1}" for i in range(0, 8, 2)]
print(f"AWG_JC={r.randint(4, 8)}\nAWG_JMIN=40\nAWG_JMAX=70")
print(f"AWG_S1={s1}\nAWG_S2={s2}\nAWG_S3={s3}\nAWG_S4={s4}")
for i, v in enumerate(h, 1):
    print(f"AWG_H{i}={v}")
PY
    chmod 0644 "$AWG_ENV"
  fi
  # shellcheck disable=SC1090
  . "$AWG_ENV"
  install -d -m 0700 /etc/amnezia/amneziawg
  AWG_ADDR="$AWG_GW4/24"
  [[ $ENABLE_IPV6 == 1 ]] && AWG_ADDR="$AWG_ADDR, $AWG_GW6/64"
  AWG_CONF=/etc/amnezia/amneziawg/$AWG_IF.conf
  if [[ ! -f $AWG_CONF ]]; then
    info "writing $AWG_CONF"
    (umask 077; cat > "$AWG_CONF" <<EOF
# Managed by Sentinel. Same server key as wg0; peers managed by sentinel-peer.
[Interface]
Address = $AWG_ADDR
ListenPort = $AWG_PORT
MTU = $MTU
PostUp = awg set %i private-key /etc/wireguard/$WG_IF.key
Jc = $AWG_JC
Jmin = $AWG_JMIN
Jmax = $AWG_JMAX
S1 = $AWG_S1
S2 = $AWG_S2
S3 = $AWG_S3
S4 = $AWG_S4
H1 = $AWG_H1
H2 = $AWG_H2
H3 = $AWG_H3
H4 = $AWG_H4
EOF
)
  else
    sed -i "/^Address = /d; s|^ListenPort = .*|ListenPort = $AWG_PORT|; s|^MTU = .*|MTU = $MTU|" "$AWG_CONF"
    sed -i "0,/^\[Interface\]/s||[Interface]\nAddress = $AWG_ADDR|" "$AWG_CONF"
  fi
  # No kernel module: awg-quick falls back to the userspace implementation.
  install -d /etc/systemd/system/awg-quick@$AWG_IF.service.d
  cat > /etc/systemd/system/awg-quick@$AWG_IF.service.d/sentinel.conf <<'EOF'
[Service]
Environment=WG_QUICK_USERSPACE_IMPLEMENTATION=amneziawg-go
EOF
fi

# ---------- DNS resolver (in-tunnel only, no query logs) ----------
info "configuring unbound"
UNBOUND_IF="    interface: $WG_GW4"
UNBOUND_ACL="    access-control: $WG_NET4 allow"
if [[ $ENABLE_IPV6 == 1 ]]; then
  UNBOUND_IF="$UNBOUND_IF
    interface: $WG_GW6"
  UNBOUND_ACL="$UNBOUND_ACL
    access-control: $WG_NET6 allow"
fi
if [[ $AWG_ENABLE == 1 ]]; then
  UNBOUND_IF="$UNBOUND_IF
    interface: $AWG_GW4"
  UNBOUND_ACL="$UNBOUND_ACL
    access-control: $AWG_NET4 allow"
  if [[ $ENABLE_IPV6 == 1 ]]; then
    UNBOUND_IF="$UNBOUND_IF
    interface: $AWG_GW6"
    UNBOUND_ACL="$UNBOUND_ACL
    access-control: $AWG_NET6 allow"
  fi
fi
cat > /etc/unbound/unbound.conf.d/sentinel.conf <<EOF
# Resolver for VPN clients only. Privacy: no query or reply logging.
server:
$UNBOUND_IF
    interface-automatic: no
    ip-freebind: yes
    access-control: 0.0.0.0/0 refuse
    access-control: ::/0 refuse
$UNBOUND_ACL
    verbosity: 0
    log-queries: no
    log-replies: no
    log-local-actions: no
    log-servfail: no
    hide-identity: yes
    hide-version: yes
    qname-minimisation: yes
    harden-glue: yes
    harden-dnssec-stripped: yes
    use-caps-for-id: yes
    prefetch: yes
EOF
# ip-freebind lets unbound start before wg0 has its address.
unbound-checkconf >/dev/null

# ---------- journald: RAM only, short retention ----------
if [[ ${VOLATILE_JOURNAL:-1} == 1 ]]; then
install -d /etc/systemd/journald.conf.d
cat > /etc/systemd/journald.conf.d/90-sentinel.conf <<'EOF'
# Operational logs live in RAM only and are lost on reboot. Nothing in this
# setup logs client destinations or DNS queries; this limits what any other
# component (sshd, kernel) leaves behind.
[Journal]
Storage=volatile
RuntimeMaxUse=64M
MaxRetentionSec=2day
EOF
systemctl restart systemd-journald
else
  warn "VOLATILE_JOURNAL=0: host journald settings left unchanged (logs may persist on disk)"
fi

# ---------- probe service ----------
info "installing probe service"
install -d -m 0755 /usr/local/lib/sentinel
install -m 0755 "$SCRIPT_DIR/sentinel-probe.py" /usr/local/lib/sentinel/sentinel-probe.py
install -m 0755 "$SCRIPT_DIR/sentinel-peer.sh" /usr/local/sbin/sentinel-peer
install -m 0644 "$SCRIPT_DIR/sentinel-probe.service" /etc/systemd/system/sentinel-probe.service

# ---------- invite enrollment ----------
if [[ $ENROLL_ENABLE == 1 ]]; then
  info "installing enrollment service (tcp/$ENROLL_PORT)"
  install -m 0755 "$SCRIPT_DIR/sentinel-enroll.py" /usr/local/lib/sentinel/sentinel-enroll.py
  install -m 0644 "$SCRIPT_DIR/sentinel-enroll.service" /etc/systemd/system/sentinel-enroll.service
  install -d -m 0700 $CONF_DIR/invites
  # Self-signed on purpose: the app pins this key's SHA-256 from the invite QR, so no CA is
  # involved. The certificate still names PUBLIC_ENDPOINT (SAN) so clients keep the platform's
  # standard hostname check instead of disabling it. Regenerated only when the endpoint
  # changes; that invalidates open invites, never enrolled devices.
  if [[ $PUBLIC_ENDPOINT =~ ^[0-9.]+$ || $PUBLIC_ENDPOINT == *:* ]]; then SAN="IP:$PUBLIC_ENDPOINT"; else SAN="DNS:$PUBLIC_ENDPOINT"; fi
  if [[ ! -f $CONF_DIR/enroll.key || "$(cat $CONF_DIR/enroll.san 2>/dev/null)" != "$SAN" ]]; then
    info "generating enrollment certificate for $SAN"
    (umask 077; openssl req -x509 -newkey ec -pkeyopt ec_paramgen_curve:P-256 -nodes -days 3650 \
      -subj "/CN=sentinel-enroll" -addext "subjectAltName=$SAN" \
      -keyout $CONF_DIR/enroll.key -out $CONF_DIR/enroll.crt 2>/dev/null)
    chmod 0644 $CONF_DIR/enroll.crt
    echo "$SAN" > $CONF_DIR/enroll.san
  fi
fi

# ---------- firewall with automatic rollback ----------
info "rendering nftables ruleset"
RULES=$(mktemp)
TUN_IFS="\"$WG_IF\""
TUN_NETS4="$WG_NET4"
TUN_GWS4="$WG_GW4"
TUN_NETS6="$WG_NET6"
AWG_INPUT=""
if [[ $AWG_ENABLE == 1 ]]; then
  TUN_IFS="$TUN_IFS, \"$AWG_IF\""
  TUN_NETS4="$TUN_NETS4, $AWG_NET4"
  TUN_GWS4="$TUN_GWS4, $AWG_GW4"
  TUN_NETS6="$TUN_NETS6, $AWG_NET6"
  AWG_INPUT="udp dport $AWG_PORT accept"
fi
ENROLL_INPUT=""
if [[ $ENROLL_ENABLE == 1 ]]; then
  # Per-source rate limit on new connections; invites are 256-bit, this only bounds load.
  # Also reachable from inside a tunnel: a phone already connected to this server (e.g.
  # with "Block connections without VPN") enrolls a second profile through the tunnel.
  ENROLL_INPUT="tcp dport $ENROLL_PORT ct state new meter enroll_rate { ip saddr limit rate 6/minute burst 6 packets } accept"
  ENROLL_INPUT="$ENROLL_INPUT; tcp dport $ENROLL_PORT ct state new meter enroll_rate6 { ip6 saddr limit rate 6/minute burst 6 packets } accept"
fi
V6_FORWARD=""
V6_NAT=""
if [[ $ENABLE_IPV6 == 1 ]]; then
  V6_FORWARD="iifname { $TUN_IFS } oifname \"$WAN_IF\" ip6 saddr { $TUN_NETS6 } ip6 daddr != @blocked6 accept"
  V6_NAT="oifname \"$WAN_IF\" ip6 saddr { $TUN_NETS6 } masquerade"
fi
ALT_REDIRECT=""
if [[ -n $ALT_PORTS ]]; then
  # Same wg0 and key; only the port the client dials differs. Conntrack maps replies back.
  ALT_REDIRECT="iifname \"$WAN_IF\" udp dport { ${ALT_PORTS// /, } } redirect to :$WG_PORT"
fi
sed -e "s|@WAN_IF@|$WAN_IF|g" -e "s|@WG_IF@|$WG_IF|g" -e "s|@WG_PORT@|$WG_PORT|g" \
    -e "s|@ALT_REDIRECT@|$ALT_REDIRECT|g" \
    -e "s|@SSH_PORT@|$SSH_PORT|g" -e "s|@PROBE_PORT@|$PROBE_PORT|g" \
    -e "s|@WG_NET4@|$WG_NET4|g" -e "s|@WG_NET6@|$WG_NET6|g" \
    -e "s|@WG_GW4@|$WG_GW4|g" \
    -e "s|@TUN_IFS@|$TUN_IFS|g" -e "s|@TUN_NETS4@|$TUN_NETS4|g" -e "s|@TUN_GWS4@|$TUN_GWS4|g" \
    -e "s|@AWG_INPUT@|$AWG_INPUT|g" -e "s|@ENROLL_INPUT@|$ENROLL_INPUT|g" \
    -e "s|@V6_FORWARD@|$V6_FORWARD|g" -e "s|@V6_NAT@|$V6_NAT|g" \
    "$SCRIPT_DIR/nftables-sentinel.nft" > "$RULES"
nft -c -f "$RULES" || die "rendered ruleset failed validation; nothing applied"

BACKUP=/root/nftables.before-sentinel.$(date -u +%Y%m%dT%H%M%SZ).nft
nft list ruleset > "$BACKUP"
info "previous ruleset saved to $BACKUP"

nft -f "$RULES"
# Rollback timer runs independently of this SSH session.
ROLLBACK_UNIT="sentinel-fw-rollback-$$"
# The timer (120 s) outlives the prompt (60 s) so a late "yes" can never race the rollback.
systemd-run --quiet --unit="$ROLLBACK_UNIT" --on-active=120 /bin/sh -c "nft flush ruleset && nft -f $BACKUP"
echo
echo ">>> Firewall applied. Open a NEW SSH session to confirm you still have access."
echo ">>> Type 'yes' within 60 seconds to keep it; otherwise it is rolled back automatically."
if read -r -t 60 answer && [[ $answer == yes ]]; then
  systemctl is-active --quiet "$ROLLBACK_UNIT.timer" ||
    die "rollback already ran; the previous firewall is active. Re-run the script."
  systemctl stop "$ROLLBACK_UNIT.timer"
  install -m 0644 "$RULES" /etc/nftables.conf
  systemctl enable --quiet nftables
  info "firewall kept and persisted to /etc/nftables.conf"
else
  die "not confirmed — the previous ruleset will be restored within 2 minutes. Nothing else was changed in the firewall."
fi
rm -f "$RULES"

# ---------- start services ----------
systemctl enable --quiet --now "wg-quick@$WG_IF"
systemctl restart "wg-quick@$WG_IF"
systemctl daemon-reload
if [[ $AWG_ENABLE == 1 ]]; then
  systemctl enable --quiet --now "awg-quick@$AWG_IF"
  systemctl restart "awg-quick@$AWG_IF"
fi
systemctl restart unbound
systemctl enable --quiet --now sentinel-probe
systemctl restart sentinel-probe
if [[ $ENROLL_ENABLE == 1 ]]; then
  systemctl enable --quiet --now sentinel-enroll
  systemctl restart sentinel-enroll
else
  systemctl disable --quiet --now sentinel-enroll 2>/dev/null || true
fi

info "done."
echo "Server public key: $(cat /etc/wireguard/$WG_IF.pub)"
echo "Add a device:      sentinel-peer add <CLIENT_PUBLIC_KEY> <label>"
[[ $ENROLL_ENABLE == 1 ]] && echo "Or invite a phone: sentinel-peer invite <label>   (one-time QR, tcp/$ENROLL_PORT)"

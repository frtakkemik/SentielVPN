#!/usr/bin/env bash
# Sentinel VPN — peer management (installed as /usr/local/sbin/sentinel-peer).
#
#   sentinel-peer add <CLIENT_PUBLIC_KEY> [label]   register a device, print its provisioning JSON
#   sentinel-peer show <CLIENT_PUBLIC_KEY>          re-print provisioning JSON (+ QR) for a device
#   sentinel-peer remove <CLIENT_PUBLIC_KEY>        revoke a device immediately
#   sentinel-peer list                              list devices and last handshake
#   sentinel-peer invite [label] [hours]            one-time invite QR (default 24 h): the phone
#                                                   enrolls its own public key, no SSH per device
#   sentinel-peer invites                           list open invites
#   sentinel-peer uninvite <id>                     cancel an open invite
#
# Only PUBLIC keys are ever handled here. The client's private key is generated
# on the phone and never leaves it. The printed JSON contains no secrets.
set -euo pipefail

die() { echo "ERROR: $*" >&2; exit 1; }
[[ $EUID -eq 0 ]] || die "run as root"

ENV_FILE=/etc/sentinel/server.env
DB=/etc/sentinel/peers.tsv
LOCK=/run/sentinel-peer.lock
WG_IF=wg0
[[ -f $ENV_FILE ]] || die "$ENV_FILE missing; run setup-server.sh first"
# shellcheck disable=SC1090
. "$ENV_FILE"
AWG_IF=awg0
AWG_ON=0
if [[ ${AWG_ENABLE:-0} == 1 && -f /etc/sentinel/awg.env ]]; then
  # shellcheck disable=SC1091
  . /etc/sentinel/awg.env
  AWG_ON=1
fi

KEY_RE='^[A-Za-z0-9+/]{42}[AEIMQUYcgkosw048]=$'
LABEL_RE='^[a-z0-9-]{1,24}$'

valid_key() { [[ $1 =~ $KEY_RE ]] || die "not a WireGuard public key"; }

endpoint() {
  if [[ $PUBLIC_ENDPOINT == *:* ]]; then echo "[$PUBLIC_ENDPOINT]:$WG_PORT"; else echo "$PUBLIC_ENDPOINT:$WG_PORT"; fi
}

print_json() { # key v4 v6
  # The IPv6 ULA address is always assigned, even without IPv6 egress, so clients route
  # ::/0 into the tunnel (dropped here) instead of letting IPv6 bypass the VPN.
  local egress=false dns="\"10.66.66.1\""
  if [[ $ENABLE_IPV6 == 1 ]]; then
    egress=true
    dns="$dns, \"fd66:66:66::1\""
  fi
  # Extra ports the server redirects to WireGuard (setup-server.sh ALT_PORTS).
  local alt="" p
  for p in ${ALT_PORTS:-}; do alt+="${alt:+, }$p"; done
  # Obfuscated transport (ADR 0004): same key, own port/subnet, public shaping parameters.
  local awg=""
  if [[ $AWG_ON == 1 ]]; then
    local h=${2##*.} adns="\"10.66.67.1\""
    [[ $ENABLE_IPV6 == 1 ]] && adns="$adns, \"fd66:66:67::1\""
    awg=", \"awg\": {\"port\": $AWG_PORT, \"addresses\": [\"10.66.67.$h/32\", \"fd66:66:67::$(printf '%x' "$h")/128\"], \"dns\": [$adns], \"probe\": \"10.66.67.1:$PROBE_PORT\", \"jc\": $AWG_JC, \"jmin\": $AWG_JMIN, \"jmax\": $AWG_JMAX, \"s1\": $AWG_S1, \"s2\": $AWG_S2, \"s3\": $AWG_S3, \"s4\": $AWG_S4, \"h1\": \"$AWG_H1\", \"h2\": \"$AWG_H2\", \"h3\": \"$AWG_H3\", \"h4\": \"$AWG_H4\"}"
  fi
  cat <<EOF
{"v": 1, "endpoint": "$(endpoint)", "altPorts": [$alt], "serverPublicKey": "$(cat /etc/wireguard/$WG_IF.pub)", "clientPublicKey": "$1", "addresses": ["$2/32", "$3/128"], "ipv6Egress": $egress, "dns": [$dns], "mtu": $MTU, "persistentKeepalive": 25, "probe": "10.66.66.1:$PROBE_PORT"$awg}
EOF
}

# Registers (idempotently) the same client key on the AmneziaWG interface.
ensure_awg_peer() { # key v4
  [[ $AWG_ON == 1 ]] || return 0
  local h=${2##*.}
  awg set "$AWG_IF" peer "$1" allowed-ips "10.66.67.$h/32,fd66:66:67::$(printf '%x' "$h")/128"
  awg-quick save "$AWG_IF" 2>/dev/null
}

# The QR goes to stderr (the operator's terminal) so stdout stays pure JSON for scripts.
# It encodes exactly the same public provisioning document.
print_qr() {
  if command -v qrencode >/dev/null && [[ -t 2 ]]; then
    echo "# scan this QR in the Sentinel app:" >&2
    qrencode -t ansiutf8 -m 2 -l M "$1" >&2
  fi
}

emit() { # key v4 v6
  local json
  json=$(print_json "$1" "$2" "$3")
  print_qr "$json"
  echo "$json"
}

row_for() { awk -F'\t' -v k="$1" 'NR>1 && $1==k' "$DB"; }

INVITES=/etc/sentinel/invites
ENROLL_CERT=/etc/sentinel/enroll.crt

host_of_endpoint() {
  if [[ $PUBLIC_ENDPOINT == *:* ]]; then echo "[$PUBLIC_ENDPOINT]"; else echo "$PUBLIC_ENDPOINT"; fi
}

# SHA-256 of the enrollment certificate's SubjectPublicKeyInfo (what the app pins).
enroll_pin() {
  openssl x509 -in "$ENROLL_CERT" -pubkey -noout | openssl pkey -pubin -outform der |
    openssl dgst -sha256 -binary | base64
}

cmd=${1:-}
exec 9>"$LOCK"
flock 9

case "$cmd" in
  add)
    key=${2:-}; label=${3:-device}
    valid_key "$key"
    [[ $label =~ $LABEL_RE ]] || die "label must match $LABEL_RE"
    existing=$(row_for "$key")
    if [[ -n $existing ]]; then
      echo "# already registered; re-printing provisioning" >&2
      ensure_awg_peer "$key" "$(cut -f3 <<<"$existing")"
      emit "$key" "$(cut -f3 <<<"$existing")" "$(cut -f4 <<<"$existing")"
      exit 0
    fi
    used=$(awk -F'\t' 'NR>1 {split($3,a,"."); print a[4]}' "$DB")
    host=""
    for i in $(seq 2 254); do
      grep -qx "$i" <<<"$used" || { host=$i; break; }
    done
    [[ -n $host ]] || die "address pool exhausted (253 peers)"
    v4="10.66.66.$host"
    v6="fd66:66:66::$(printf '%x' "$host")"
    allowed="$v4/32,$v6/128"
    wg set "$WG_IF" peer "$key" allowed-ips "$allowed"
    wg-quick save "$WG_IF"
    ensure_awg_peer "$key" "$v4"
    printf '%s\t%s\t%s\t%s\t%s\n' "$key" "$label" "$v4" "$v6" "$(date -u +%Y-%m-%dT%H:%M:%SZ)" >> "$DB"
    echo "# registered $label -> $v4 ${v6}" >&2
    echo "# or paste the following line into the app:" >&2
    emit "$key" "$v4" "$v6"
    ;;
  show)
    key=${2:-}; valid_key "$key"
    existing=$(row_for "$key"); [[ -n $existing ]] || die "unknown peer"
    emit "$key" "$(cut -f3 <<<"$existing")" "$(cut -f4 <<<"$existing")"
    ;;
  remove)
    key=${2:-}; valid_key "$key"
    [[ -n $(row_for "$key") ]] || die "unknown peer"
    wg set "$WG_IF" peer "$key" remove
    wg-quick save "$WG_IF"
    if [[ $AWG_ON == 1 ]]; then awg set "$AWG_IF" peer "$key" remove; awg-quick save "$AWG_IF" 2>/dev/null; fi
    tmp=$(mktemp); awk -F'\t' -v k="$key" 'NR==1 || $1!=k' "$DB" > "$tmp"
    install -m 0600 "$tmp" "$DB"; rm -f "$tmp"
    echo "revoked" >&2
    ;;
  invite)
    [[ ${ENROLL_ENABLE:-0} == 1 && -f $ENROLL_CERT ]] || die "enrollment is disabled (ENROLL_ENABLE=1 in setup-server.sh)"
    label=${2:-device}; hours=${3:-24}
    [[ $label =~ $LABEL_RE ]] || die "label must match $LABEL_RE"
    [[ $hours =~ ^[0-9]+$ ]] && (( hours >= 1 && hours <= 168 )) || die "hours must be 1..168"
    install -d -m 0700 "$INVITES"
    # 256-bit token, base64url without padding (43 chars). Only its SHA-256 is stored.
    token=$(head -c 32 /dev/urandom | base64 | tr '+/' '-_' | tr -d '=\n')
    id=$(printf '%s' "$token" | sha256sum | cut -d' ' -f1)
    expires=$(( $(date +%s) + hours * 3600 ))
    (umask 077; printf '%s\t%s\n' "$label" "$expires" > "$INVITES/$id")
    json=$(printf '{"v": 1, "type": "invite", "name": "%s", "enroll": "%s:%s", "pin": "sha256/%s", "serverPublicKey": "%s", "token": "%s"}' \
      "$label" "$(host_of_endpoint)" "$ENROLL_PORT" "$(enroll_pin)" "$(cat /etc/wireguard/$WG_IF.pub)" "$token")
    echo "# one-time invite '$label', valid until $(date -u -d "@$expires" +%Y-%m-%dT%H:%M:%SZ) (id ${id:0:12})" >&2
    echo "# in the app: Servers > Scan invite QR. Treat it like a password until it is used." >&2
    print_qr "$json"
    echo "$json"
    ;;
  invites)
    now=$(date +%s)
    printf '%-14s %-24s %s\n' ID LABEL EXPIRES
    shopt -s nullglob
    for f in "$INVITES"/*; do
      [[ $f == *.claimed.* ]] && continue
      IFS=$'\t' read -r label expires < "$f"
      if (( expires < now )); then rm -f "$f"; continue; fi
      printf '%-14s %-24s %s\n' "$(basename "$f" | cut -c1-12)" "$label" "$(date -u -d "@$expires" +%Y-%m-%dT%H:%M:%SZ)"
    done
    ;;
  uninvite)
    id=${2:-}
    [[ $id =~ ^[0-9a-f]{12,64}$ ]] || die "give the invite id shown by 'sentinel-peer invites'"
    shopt -s nullglob
    matches=("$INVITES/$id"*)
    (( ${#matches[@]} == 1 )) || die "no single invite matches $id"
    rm -f "${matches[0]}"
    echo "invite cancelled" >&2
    ;;
  list)
    declare -A hs=()
    while read -r k t; do hs[$k]=$t; done < <(wg show "$WG_IF" latest-handshakes)
    printf '%-10s %-24s %-14s %s\n' KEY LABEL IPV4 LAST_HANDSHAKE
    tail -n +2 "$DB" | while IFS=$'\t' read -r k label v4 _v6 _created; do
      t=${hs[$k]:-0}
      when=$([[ $t -gt 0 ]] && date -u -d "@$t" +%Y-%m-%dT%H:%M:%SZ || echo never)
      printf '%-10s %-24s %-14s %s\n' "${k:0:8}" "$label" "$v4" "$when"
    done
    ;;
  *)
    sed -n '2,13p' "$0" | sed 's/^# \{0,1\}//'
    exit 1
    ;;
esac

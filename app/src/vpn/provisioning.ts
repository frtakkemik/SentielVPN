/**
 * Validation of the server provisioning document (format v1).
 *
 * The document is produced by `server/sentinel-peer.sh add` after the client's
 * PUBLIC key was registered. It never contains a private or preshared key.
 * Native code re-validates it authoritatively (Kotlin/Swift); this mirror exists
 * for immediate UI feedback and is covered by unit tests so both stay aligned.
 *
 * Deliberately not part of the document: AllowedIPs. The client always routes
 * 0.0.0.0/0 and ::/0 through the tunnel, so a malicious or broken config cannot
 * silently turn the VPN into a split tunnel that leaks traffic.
 */

export const PROVISIONING_MAX_BYTES = 4096;
export const MTU_MIN = 1280;
export const MTU_MAX = 1420;
export const MTU_DEFAULT = 1280;
export const KEEPALIVE_DEFAULT = 25;

export interface ProvisioningDoc {
  v: 1;
  endpoint: { host: string; port: number };
  serverPublicKey: string;
  clientPublicKey: string;
  addresses: string[];
  /** Whether the server forwards IPv6 to the internet (otherwise IPv6 is captured and dropped). */
  ipv6Egress: boolean;
  dns: string[];
  mtu: number;
  persistentKeepalive: number;
  probe: { host: string; port: number } | null;
  /** Extra UDP ports on the same host the server redirects to WireGuard (tried in order). */
  altPorts: number[];
}

export type ProvisioningIssue =
  | 'TOO_LARGE'
  | 'NOT_JSON'
  | 'UNSUPPORTED_VERSION'
  | 'BAD_ENDPOINT'
  | 'BAD_SERVER_KEY'
  | 'BAD_CLIENT_KEY'
  | 'CLIENT_KEY_MISMATCH'
  | 'BAD_ADDRESSES'
  | 'BAD_DNS'
  | 'BAD_MTU'
  | 'BAD_KEEPALIVE'
  | 'BAD_PROBE'
  | 'BAD_ALT_PORTS';

export type ProvisioningResult =
  | { ok: true; doc: ProvisioningDoc }
  | { ok: false; issue: ProvisioningIssue };

// ---------- primitive validators (exported for tests) ----------

export function isIpv4(s: string): boolean {
  const parts = s.split('.');
  return (
    parts.length === 4 &&
    parts.every(p => /^(0|[1-9]\d{0,2})$/.test(p) && Number(p) <= 255)
  );
}

export function isIpv6(s: string): boolean {
  if (s.length < 2 || s.length > 39 || !/^[0-9a-fA-F:]+$/.test(s)) {
    return false;
  }
  const doubleColon = s.split('::');
  if (doubleColon.length > 2) {
    return false;
  }
  const groups = (part: string) => (part === '' ? [] : part.split(':'));
  const head = groups(doubleColon[0] ?? '');
  const tail = groups(doubleColon[1] ?? '');
  const all = [...head, ...tail];
  if (!all.every(g => /^[0-9a-fA-F]{1,4}$/.test(g))) {
    return false;
  }
  return doubleColon.length === 2 ? all.length < 8 : all.length === 8;
}

export function isHostname(s: string): boolean {
  if (s.length === 0 || s.length > 253) {
    return false;
  }
  const labels = s.split('.');
  return labels.every(l => /^[a-zA-Z0-9]([a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?$/.test(l));
}

/** WireGuard key: base64 of exactly 32 bytes (44 chars, single '=' padding). */
export function isWireGuardKey(s: string): boolean {
  return /^[A-Za-z0-9+/]{42}[AEIMQUYcgkosw048]=$/.test(s);
}

function isPort(n: number): boolean {
  return Number.isInteger(n) && n >= 1 && n <= 65535;
}

/** Parses 'host:port', '[v6]:port'. Returns null when invalid. */
export function parseHostPort(
  s: string,
): { host: string; port: number; kind: 'ipv4' | 'ipv6' | 'hostname' } | null {
  let host: string;
  let portStr: string;
  const v6 = /^\[([^\]]+)\]:(\d{1,5})$/.exec(s);
  if (v6) {
    host = v6[1] ?? '';
    portStr = v6[2] ?? '';
    if (!isIpv6(host)) {
      return null;
    }
  } else {
    const m = /^([^:[\]]+):(\d{1,5})$/.exec(s);
    if (!m) {
      return null;
    }
    host = m[1] ?? '';
    portStr = m[2] ?? '';
  }
  const port = Number(portStr);
  if (!isPort(port)) {
    return null;
  }
  if (isIpv6(host)) {
    return { host, port, kind: 'ipv6' };
  }
  if (isIpv4(host)) {
    return { host, port, kind: 'ipv4' };
  }
  return isHostname(host) ? { host, port, kind: 'hostname' } : null;
}

/** Client interface addresses must be single-host routes. */
export function isHostCidr(s: string): boolean {
  const [ip = '', prefix, ...rest] = s.split('/');
  if (rest.length > 0 || prefix === undefined) {
    return false;
  }
  if (isIpv4(ip)) {
    return prefix === '32';
  }
  return isIpv6(ip) && prefix === '128';
}

/**
 * The probe may only target private in-tunnel infrastructure (RFC 1918 /
 * RFC 4193), so a hostile config cannot make the app contact arbitrary hosts.
 */
export function isPrivateIpv4(s: string): boolean {
  if (!isIpv4(s)) {
    return false;
  }
  const [a = -1, b = -1] = s.split('.').map(Number);
  return a === 10 || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168);
}

// ---------- document validation ----------

export function validateProvisioning(
  text: string,
  expectedClientPublicKey: string,
): ProvisioningResult {
  if (text.length > PROVISIONING_MAX_BYTES) {
    return { ok: false, issue: 'TOO_LARGE' };
  }
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return { ok: false, issue: 'NOT_JSON' };
  }
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) {
    return { ok: false, issue: 'NOT_JSON' };
  }
  const o = raw as Record<string, unknown>;

  if (o.v !== 1) {
    return { ok: false, issue: 'UNSUPPORTED_VERSION' };
  }

  const endpoint =
    typeof o.endpoint === 'string' ? parseHostPort(o.endpoint) : null;
  if (!endpoint) {
    return { ok: false, issue: 'BAD_ENDPOINT' };
  }

  if (typeof o.serverPublicKey !== 'string' || !isWireGuardKey(o.serverPublicKey)) {
    return { ok: false, issue: 'BAD_SERVER_KEY' };
  }
  if (typeof o.clientPublicKey !== 'string' || !isWireGuardKey(o.clientPublicKey)) {
    return { ok: false, issue: 'BAD_CLIENT_KEY' };
  }
  if (o.clientPublicKey !== expectedClientPublicKey) {
    // Pasting a document generated for another device/profile would never handshake.
    return { ok: false, issue: 'CLIENT_KEY_MISMATCH' };
  }

  const addresses = o.addresses;
  if (
    !Array.isArray(addresses) ||
    addresses.length !== 2 ||
    !addresses.every(a => typeof a === 'string' && isHostCidr(a)) ||
    addresses.filter(a => isIpv4((a as string).split('/')[0] ?? '')).length !== 1
  ) {
    // Exactly one IPv4 and one IPv6 host address. The IPv6 address is required even
    // when the server has no IPv6 egress: it makes both OSes route ::/0 into the
    // tunnel (where the server drops it) instead of letting IPv6 bypass the VPN.
    return { ok: false, issue: 'BAD_ADDRESSES' };
  }

  const ipv6Egress = o.ipv6Egress === undefined ? false : o.ipv6Egress;
  if (typeof ipv6Egress !== 'boolean') {
    return { ok: false, issue: 'BAD_ADDRESSES' };
  }

  const dns = o.dns;
  if (
    !Array.isArray(dns) ||
    dns.length < 1 ||
    dns.length > 4 ||
    !dns.every(d => typeof d === 'string' && (isIpv4(d) || isIpv6(d)))
  ) {
    return { ok: false, issue: 'BAD_DNS' };
  }

  const mtu = o.mtu === undefined ? MTU_DEFAULT : o.mtu;
  if (typeof mtu !== 'number' || !Number.isInteger(mtu) || mtu < MTU_MIN || mtu > MTU_MAX) {
    return { ok: false, issue: 'BAD_MTU' };
  }

  const keepalive =
    o.persistentKeepalive === undefined ? KEEPALIVE_DEFAULT : o.persistentKeepalive;
  if (
    typeof keepalive !== 'number' ||
    !Number.isInteger(keepalive) ||
    keepalive < 0 ||
    keepalive > 120
  ) {
    return { ok: false, issue: 'BAD_KEEPALIVE' };
  }

  let probe: ProvisioningDoc['probe'] = null;
  if (o.probe !== undefined && o.probe !== null) {
    const p = typeof o.probe === 'string' ? parseHostPort(o.probe) : null;
    if (!p || p.kind !== 'ipv4' || !isPrivateIpv4(p.host)) {
      return { ok: false, issue: 'BAD_PROBE' };
    }
    probe = { host: p.host, port: p.port };
  }

  let altPorts: number[] = [];
  if (o.altPorts !== undefined) {
    const a = o.altPorts;
    if (
      !Array.isArray(a) ||
      a.length > 3 ||
      !a.every(x => typeof x === 'number' && isPort(x) && x !== endpoint.port) ||
      new Set(a).size !== a.length
    ) {
      return { ok: false, issue: 'BAD_ALT_PORTS' };
    }
    altPorts = a as number[];
  }

  return {
    ok: true,
    doc: {
      v: 1,
      endpoint: { host: endpoint.host, port: endpoint.port },
      serverPublicKey: o.serverPublicKey,
      clientPublicKey: o.clientPublicKey,
      addresses: addresses as string[],
      ipv6Egress,
      dns: dns as string[],
      mtu,
      persistentKeepalive: keepalive,
      probe,
      altPorts,
    },
  };
}

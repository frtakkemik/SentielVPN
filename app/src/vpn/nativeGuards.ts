/**
 * Runtime validation of everything that crosses the native bridge.
 * Native code is trusted more than the network, but a bug or version skew must
 * produce an explicit error state — never a silently wrong "connected" UI.
 */
import { parseErrorCode, VpnError } from './errors';
import type {
  Diagnostics,
  NetworkReport,
  OsToggle,
  ProbeResult,
  Profile,
  TunnelState,
  TunnelStatus,
} from './types';

type Obj = Record<string, unknown>;

function asObject(value: unknown): Obj {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    throw new VpnError('UNKNOWN', 'native payload is not an object');
  }
  return value as Obj;
}

function str(o: Obj, key: string): string {
  const v = o[key];
  if (typeof v !== 'string') {
    throw new VpnError('UNKNOWN', `native field ${key} is not a string`);
  }
  return v;
}

function num(o: Obj, key: string): number {
  const v = o[key];
  if (typeof v !== 'number' || !Number.isFinite(v)) {
    throw new VpnError('UNKNOWN', `native field ${key} is not a number`);
  }
  return v;
}

function bool(o: Obj, key: string): boolean {
  const v = o[key];
  if (typeof v !== 'boolean') {
    throw new VpnError('UNKNOWN', `native field ${key} is not a boolean`);
  }
  return v;
}

function strArray(o: Obj, key: string): string[] {
  const v = o[key];
  if (!Array.isArray(v) || !v.every(x => typeof x === 'string')) {
    throw new VpnError('UNKNOWN', `native field ${key} is not a string[]`);
  }
  return v as string[];
}

const nonEmpty = (s: string): string | null => (s === '' ? null : s);
const positive = (n: number): number | null => (n > 0 ? n : null);

const TUNNEL_STATES: ReadonlySet<string> = new Set<TunnelState>([
  'down',
  'connecting',
  'up',
  'disconnecting',
]);

function tunnelState(o: Obj, key: string): TunnelState {
  const v = str(o, key);
  if (!TUNNEL_STATES.has(v)) {
    throw new VpnError('UNKNOWN', `unknown tunnel state ${v}`);
  }
  return v as TunnelState;
}

function osToggle(o: Obj, key: string): OsToggle {
  const v = str(o, key);
  return v === 'on' || v === 'off' ? v : 'unknown';
}

export function parseTunnelStatus(raw: unknown): TunnelStatus {
  const o = asObject(raw);
  return {
    seq: num(o, 'seq'),
    tunnel: tunnelState(o, 'tunnel'),
    activeProfileId: nonEmpty(str(o, 'activeProfileId')),
    errorCode: parseErrorCode(str(o, 'errorCode')),
  };
}

export function parseProfile(raw: unknown): Profile {
  const o = asObject(raw);
  return {
    id: str(o, 'id'),
    name: str(o, 'name'),
    publicKey: str(o, 'publicKey'),
    complete: bool(o, 'complete'),
    endpoint: nonEmpty(str(o, 'endpoint')),
    addresses: strArray(o, 'addresses'),
    dns: strArray(o, 'dns'),
    ipv6Egress: bool(o, 'ipv6Egress'),
    hasProbe: bool(o, 'hasProbe'),
    // Older native builds may not send these; absent means "no obfuscated transport".
    hasStealth: o.hasStealth === true,
    selected: o.selected === true,
    transportMode: o.transportMode === 'stealth' ? 'stealth' : 'auto',
  };
}

export function parseDiagnostics(raw: unknown): Diagnostics {
  const o = asObject(raw);
  const platform = str(o, 'platform');
  if (platform !== 'android' && platform !== 'ios') {
    throw new VpnError('UNKNOWN', 'unknown platform');
  }
  return {
    tunnel: tunnelState(o, 'tunnel'),
    activeProfileId: nonEmpty(str(o, 'activeProfileId')),
    lastHandshakeEpochMs: positive(num(o, 'lastHandshakeEpochMs')),
    rxBytes: num(o, 'rxBytes'),
    txBytes: num(o, 'txBytes'),
    alwaysOn: osToggle(o, 'alwaysOn'),
    lockdown: osToggle(o, 'lockdown'),
    backendVersion: str(o, 'backendVersion'),
    // Older native builds may not send it; absent means unknown, not an error.
    transport: typeof o.transport === 'string' && o.transport !== '' ? o.transport : null,
    platform,
  };
}

const TRANSPORTS: ReadonlySet<string> = new Set(['wifi', 'cellular', 'ethernet', 'other', 'none']);

export function parseNetworkReport(raw: unknown): NetworkReport {
  const o = asObject(raw);
  const transport = str(o, 'transport');
  const otherVpn = str(o, 'otherVpn');
  return {
    hasNetwork: bool(o, 'hasNetwork'),
    validated: bool(o, 'validated'),
    captivePortal: bool(o, 'captivePortal'),
    transport: (TRANSPORTS.has(transport) ? transport : 'other') as NetworkReport['transport'],
    otherVpn: otherVpn === 'yes' || otherVpn === 'no' ? otherVpn : 'unknown',
    vpnPermission: bool(o, 'vpnPermission'),
  };
}

export function parseProbeResult(raw: unknown): ProbeResult {
  const o = asObject(raw);
  const ok = bool(o, 'ok');
  return {
    ok,
    errorCode: ok ? null : parseErrorCode(str(o, 'errorCode')) ?? 'UNKNOWN',
    clientTunnelIp: nonEmpty(str(o, 'clientTunnelIp')),
    serverEgressIpv4: nonEmpty(str(o, 'serverEgressIpv4')),
    serverEgressIpv6: nonEmpty(str(o, 'serverEgressIpv6')),
    rttMs: ok ? positive(num(o, 'rttMs')) : null,
    checkedAtEpochMs: num(o, 'checkedAtEpochMs'),
  };
}

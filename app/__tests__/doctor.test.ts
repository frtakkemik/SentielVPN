import { diagnose, NO_HANDSHAKE_GRACE_MS, type DoctorInput } from '../src/vpn/doctor';
import type { NetworkReport } from '../src/vpn/types';

const T0 = 1_700_000_000_000;
const net: NetworkReport = {
  hasNetwork: true,
  validated: true,
  captivePortal: false,
  transport: 'wifi',
  otherVpn: 'no',
  vpnPermission: true,
};
const healthy: DoctorInput = {
  hasProfile: true,
  network: net,
  tunnel: 'up',
  upSinceMs: T0,
  lastHandshakeMs: T0 + 1_000,
  probeOffered: true,
  probe: {
    ok: true,
    errorCode: null,
    clientTunnelIp: '10.66.66.2',
    serverEgressIpv4: null,
    serverEgressIpv6: null,
    rttMs: 30,
    checkedAtEpochMs: T0 + 2_000,
  },
  nowMs: T0 + 5_000,
};
const culpritOf = (patch: Partial<DoctorInput>) => diagnose({ ...healthy, ...patch }).culprit;

describe('Connection Doctor', () => {
  it('reports all good only when every observable check passes', () => {
    const r = diagnose(healthy);
    expect(r.culprit).toBeNull();
    expect(r.checks.every(c => c.status === 'pass')).toBe(true);
  });

  it('blames a missing profile first', () => {
    expect(culpritOf({ hasProfile: false, tunnel: 'down' })).toMatchObject({ id: 'profile', fix: 'addServer' });
  });

  it('detects being offline before anything tunnel-related', () => {
    expect(culpritOf({ network: { ...net, hasNetwork: false }, tunnel: 'down' })).toMatchObject({
      id: 'network',
      reason: 'offline',
    });
  });

  it('points to the Wi-Fi login page when a captive portal is present', () => {
    expect(culpritOf({ network: { ...net, validated: false, captivePortal: true }, tunnel: 'down' })).toMatchObject({
      id: 'captivePortal',
      fix: 'loginToWifi',
    });
  });

  it('detects another VPN app holding the VPN slot', () => {
    expect(culpritOf({ network: { ...net, otherVpn: 'yes' }, tunnel: 'down' })).toMatchObject({
      id: 'otherVpn',
      fix: 'openVpnSettings',
    });
  });

  it('asks to connect when permission is missing', () => {
    expect(culpritOf({ network: { ...net, vpnPermission: false }, tunnel: 'down' })).toMatchObject({
      id: 'permission',
      fix: 'connect',
    });
  });

  it('suggests connecting when simply disconnected', () => {
    expect(culpritOf({ tunnel: 'down', lastHandshakeMs: null, probe: null })).toMatchObject({ id: 'tunnel', fix: 'connect' });
  });

  it('waits briefly for the first handshake, then blames the server path', () => {
    expect(culpritOf({ lastHandshakeMs: null, probe: null, nowMs: T0 + 5_000 })).toMatchObject({
      id: 'handshake',
      status: 'warn',
    });
    expect(
      culpritOf({ lastHandshakeMs: null, probe: null, nowMs: T0 + NO_HANDSHAKE_GRACE_MS + 1 }),
    ).toMatchObject({ id: 'handshake', reason: 'never', fix: 'reconnect' });
  });

  it('suggests the blocking-resistant mode when the server never answers and it is available', () => {
    expect(
      culpritOf({ lastHandshakeMs: null, probe: null, nowMs: T0 + NO_HANDSHAKE_GRACE_MS + 1, stealthSuggestible: true }),
    ).toMatchObject({ id: 'handshake', reason: 'neverStealth', fix: 'enableStealth' });
  });

  it('flags a stale handshake', () => {
    expect(culpritOf({ lastHandshakeMs: T0, nowMs: T0 + 200_000 })).toMatchObject({ id: 'handshake', reason: 'stale' });
  });

  it('flags an unreachable or mismatching probe', () => {
    const failed = { ...healthy.probe!, ok: false, errorCode: 'PROBE_UNREACHABLE' as const };
    expect(culpritOf({ probe: failed })).toMatchObject({ id: 'probe', reason: 'unreachable' });
    expect(culpritOf({ probe: { ...failed, errorCode: 'PROBE_MISMATCH' } })).toMatchObject({ id: 'probe', reason: 'mismatch' });
  });

  it('never claims what it cannot observe', () => {
    const r = diagnose({ ...healthy, network: null, probeOffered: false });
    expect(r.checks.find(c => c.id === 'network')?.status).toBe('warn');
    expect(r.checks.find(c => c.id === 'permission')?.status).toBe('skip');
    expect(r.checks.find(c => c.id === 'probe')?.status).toBe('skip');
    const ios = diagnose({ ...healthy, network: { ...net, otherVpn: 'unknown' } });
    expect(ios.checks.find(c => c.id === 'otherVpn')?.status).toBe('skip');
  });
});

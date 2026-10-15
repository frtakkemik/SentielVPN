import {
  canConnect,
  canDisconnect,
  derivePhase,
  HANDSHAKE_FRESH_MS,
  initialVpnState,
  PROBE_FRESH_MS,
  vpnReducer,
  type VpnEvent,
  type VpnState,
} from '../src/vpn/stateMachine';
import type { ProbeResult, TunnelStatus } from '../src/vpn/types';

const T0 = 1_700_000_000_000;

function status(seq: number, tunnel: TunnelStatus['tunnel'], extra: Partial<TunnelStatus> = {}): TunnelStatus {
  return { seq, tunnel, activeProfileId: tunnel === 'down' ? null : 'p1', errorCode: null, ...extra };
}

function run(events: VpnEvent[], from: VpnState = initialVpnState): VpnState {
  return events.reduce(vpnReducer, from);
}

const okProbe = (at: number): ProbeResult => ({
  ok: true,
  errorCode: null,
  clientTunnelIp: '10.66.66.2',
  serverEgressIpv4: '203.0.113.10',
  serverEgressIpv6: null,
  rttMs: 42,
  checkedAtEpochMs: at,
});

describe('derivePhase', () => {
  it('is notConfigured without a complete profile', () => {
    const s = run([{ type: 'nativeStatus', status: status(1, 'down'), nowMs: T0 }]);
    expect(derivePhase(s, T0)).toBe('notConfigured');
  });

  it('is disconnected with a profile and a down tunnel', () => {
    const s = run([
      { type: 'profilesLoaded', hasCompleteProfile: true },
      { type: 'nativeStatus', status: status(1, 'down'), nowMs: T0 },
    ]);
    expect(derivePhase(s, T0)).toBe('disconnected');
  });

  it('never reports connected just because a connect was requested', () => {
    const s = run([
      { type: 'profilesLoaded', hasCompleteProfile: true },
      { type: 'commandStarted', command: 'connect' },
      { type: 'commandSucceeded' },
    ]);
    expect(derivePhase(s, T0)).toBe('disconnected');
  });

  it('stays connecting while the OS tunnel is up but no handshake happened', () => {
    const s = run([
      { type: 'profilesLoaded', hasCompleteProfile: true },
      { type: 'nativeStatus', status: status(1, 'up'), nowMs: T0 },
    ]);
    expect(derivePhase(s, T0 + 5_000)).toBe('connecting');
  });

  it('is connected with a fresh handshake, verified only after a probe in this session', () => {
    let s = run([
      { type: 'profilesLoaded', hasCompleteProfile: true },
      { type: 'nativeStatus', status: status(1, 'up'), nowMs: T0 },
      { type: 'handshakeObserved', lastHandshakeMs: T0 + 1_000 },
    ]);
    expect(derivePhase(s, T0 + 2_000)).toBe('connected');
    s = vpnReducer(s, { type: 'probeCompleted', result: okProbe(T0 + 3_000) });
    expect(derivePhase(s, T0 + 4_000)).toBe('verified');
  });

  it('does not count a failed probe as verification', () => {
    const s = run([
      { type: 'profilesLoaded', hasCompleteProfile: true },
      { type: 'nativeStatus', status: status(1, 'up'), nowMs: T0 },
      { type: 'handshakeObserved', lastHandshakeMs: T0 + 1_000 },
      {
        type: 'probeCompleted',
        result: { ...okProbe(T0 + 2_000), ok: false, errorCode: 'PROBE_MISMATCH' },
      },
    ]);
    // Never verified; a mismatch means traffic is not where we think it is.
    expect(derivePhase(s, T0 + 3_000)).toBe('reconnecting');
  });

  it('expires verification and handshake freshness', () => {
    const s = run([
      { type: 'profilesLoaded', hasCompleteProfile: true },
      { type: 'nativeStatus', status: status(1, 'up'), nowMs: T0 },
      { type: 'handshakeObserved', lastHandshakeMs: T0 },
      { type: 'probeCompleted', result: okProbe(T0) },
    ]);
    expect(derivePhase(s, T0 + PROBE_FRESH_MS - 1)).toBe('reconnecting'); // handshake already stale
    const refreshed = vpnReducer(s, { type: 'handshakeObserved', lastHandshakeMs: T0 + PROBE_FRESH_MS });
    expect(derivePhase(refreshed, T0 + PROBE_FRESH_MS + 1)).toBe('connected');
  });

  it('reports reconnecting when the handshake goes stale', () => {
    const s = run([
      { type: 'profilesLoaded', hasCompleteProfile: true },
      { type: 'nativeStatus', status: status(1, 'up'), nowMs: T0 },
      { type: 'handshakeObserved', lastHandshakeMs: T0 },
    ]);
    expect(derivePhase(s, T0 + HANDSHAKE_FRESH_MS + 1)).toBe('reconnecting');
  });

  it('maps permission errors to permissionRequired', () => {
    const s = run([
      { type: 'profilesLoaded', hasCompleteProfile: true },
      { type: 'commandStarted', command: 'connect' },
      { type: 'commandFailed', code: 'PERMISSION_DENIED' },
    ]);
    expect(derivePhase(s, T0)).toBe('permissionRequired');
  });

  it('maps other errors to failed and clears them on the next command', () => {
    let s = run([
      { type: 'profilesLoaded', hasCompleteProfile: true },
      { type: 'commandStarted', command: 'connect' },
      { type: 'commandFailed', code: 'TUNNEL_START_FAILED' },
    ]);
    expect(derivePhase(s, T0)).toBe('failed');
    s = vpnReducer(s, { type: 'commandStarted', command: 'connect' });
    expect(derivePhase(s, T0)).toBe('connecting');
  });

  it('surfaces a tunnel stopped outside the app as failed', () => {
    const s = run([
      { type: 'profilesLoaded', hasCompleteProfile: true },
      { type: 'nativeStatus', status: status(1, 'up'), nowMs: T0 },
      { type: 'nativeStatus', status: status(2, 'down', { errorCode: 'TUNNEL_STOPPED_EXTERNALLY' }), nowMs: T0 },
    ]);
    expect(derivePhase(s, T0)).toBe('failed');
  });

  it('shows disconnecting while a disconnect is pending', () => {
    const s = run([
      { type: 'profilesLoaded', hasCompleteProfile: true },
      { type: 'nativeStatus', status: status(1, 'up'), nowMs: T0 },
      { type: 'commandStarted', command: 'disconnect' },
    ]);
    expect(derivePhase(s, T0)).toBe('disconnecting');
  });
});

describe('liveness probe', () => {
  const unreachable = (at: number): ProbeResult => ({
    ...okProbe(at),
    ok: false,
    errorCode: 'PROBE_UNREACHABLE',
    rttMs: null,
  });
  const up = (): VpnState =>
    run([
      { type: 'profilesLoaded', hasCompleteProfile: true },
      { type: 'nativeStatus', status: status(1, 'up'), nowMs: T0 },
      { type: 'handshakeObserved', lastHandshakeMs: T0 + 1_000 },
      { type: 'probeCompleted', result: okProbe(T0 + 2_000) },
    ]);

  it('drops to reconnecting after two consecutive unreachable probes, before the handshake expires', () => {
    let s = vpnReducer(up(), { type: 'probeCompleted', result: unreachable(T0 + 30_000) });
    expect(derivePhase(s, T0 + 31_000)).toBe('connected');
    s = vpnReducer(s, { type: 'probeCompleted', result: unreachable(T0 + 60_000) });
    expect(derivePhase(s, T0 + 61_000)).toBe('reconnecting');
  });

  it('recovers after one successful probe', () => {
    let s = vpnReducer(up(), { type: 'probeCompleted', result: unreachable(T0 + 30_000) });
    s = vpnReducer(s, { type: 'probeCompleted', result: unreachable(T0 + 60_000) });
    s = vpnReducer(s, { type: 'handshakeObserved', lastHandshakeMs: T0 + 80_000 });
    s = vpnReducer(s, { type: 'probeCompleted', result: okProbe(T0 + 90_000) });
    expect(s.probeFailures).toBe(0);
    expect(derivePhase(s, T0 + 91_000)).toBe('verified');
  });

  it('treats a single mismatch as not verified immediately, and recovers on a good probe', () => {
    let s = vpnReducer(up(), {
      type: 'probeCompleted',
      result: { ...unreachable(T0 + 30_000), errorCode: 'PROBE_MISMATCH' },
    });
    expect(s.probeFailures).toBe(0); // not part of the unreachable streak
    expect(derivePhase(s, T0 + 31_000)).toBe('reconnecting');
    s = vpnReducer(s, { type: 'probeCompleted', result: okProbe(T0 + 40_000) });
    expect(derivePhase(s, T0 + 41_000)).toBe('verified');
  });

  it('resets the streak for a new session', () => {
    let s = vpnReducer(up(), { type: 'probeCompleted', result: unreachable(T0 + 30_000) });
    s = vpnReducer(s, { type: 'probeCompleted', result: unreachable(T0 + 60_000) });
    s = vpnReducer(s, { type: 'nativeStatus', status: status(2, 'down'), nowMs: T0 + 70_000 });
    s = vpnReducer(s, { type: 'nativeStatus', status: status(3, 'up'), nowMs: T0 + 80_000 });
    expect(s.probeFailures).toBe(0);
  });
});

describe('vpnReducer event ordering', () => {
  it('drops stale and duplicate native events', () => {
    const s = run([
      { type: 'nativeStatus', status: status(5, 'up'), nowMs: T0 },
      { type: 'nativeStatus', status: status(4, 'down'), nowMs: T0 },
      { type: 'nativeStatus', status: status(5, 'down'), nowMs: T0 },
    ]);
    expect(s.status?.tunnel).toBe('up');
    expect(s.lastSeq).toBe(5);
  });

  it('discards handshake and probe evidence from a previous session', () => {
    const s = run([
      { type: 'nativeStatus', status: status(1, 'up'), nowMs: T0 },
      { type: 'handshakeObserved', lastHandshakeMs: T0 },
      { type: 'probeCompleted', result: okProbe(T0) },
      { type: 'nativeStatus', status: status(2, 'down'), nowMs: T0 + 1 },
      { type: 'nativeStatus', status: status(3, 'up'), nowMs: T0 + 2 },
    ]);
    expect(s.lastHandshakeMs).toBeNull();
    expect(s.probe).toBeNull();
    expect(s.upSinceMs).toBe(T0 + 2);
  });

  it('resets evidence when the active profile changes while up', () => {
    const s = run([
      { type: 'nativeStatus', status: status(1, 'up'), nowMs: T0 },
      { type: 'handshakeObserved', lastHandshakeMs: T0 },
      { type: 'nativeStatus', status: status(2, 'up', { activeProfileId: 'p2' }), nowMs: T0 + 5 },
    ]);
    expect(s.lastHandshakeMs).toBeNull();
    expect(s.upSinceMs).toBe(T0 + 5);
  });

  it('ignores handshake and probe updates while the tunnel is not up', () => {
    const s = run([
      { type: 'nativeStatus', status: status(1, 'down'), nowMs: T0 },
      { type: 'handshakeObserved', lastHandshakeMs: T0 },
      { type: 'probeCompleted', result: okProbe(T0) },
    ]);
    expect(s.lastHandshakeMs).toBeNull();
    expect(s.probe).toBeNull();
  });

  it('rejects a probe that predates the current session', () => {
    const s = run([
      { type: 'profilesLoaded', hasCompleteProfile: true },
      { type: 'nativeStatus', status: status(1, 'up'), nowMs: T0 + 10_000 },
      { type: 'handshakeObserved', lastHandshakeMs: T0 + 10_000 },
      { type: 'probeCompleted', result: okProbe(T0) },
    ]);
    expect(derivePhase(s, T0 + 11_000)).toBe('connected');
  });
});

describe('command guards', () => {
  it('prevents double connect and invalid disconnect', () => {
    expect(canConnect('connecting')).toBe(false);
    expect(canConnect('connected')).toBe(false);
    expect(canConnect('notConfigured')).toBe(false);
    expect(canConnect('disconnected')).toBe(true);
    expect(canConnect('failed')).toBe(true);
    expect(canDisconnect('disconnected')).toBe(false);
    expect(canDisconnect('reconnecting')).toBe(true);
  });
});

import type {
  ProbeResult,
  TunnelStatus,
  VpnErrorCode,
  VpnPhase,
} from './types';

/**
 * WireGuard rejects sessions older than REJECT_AFTER_TIME (180 s); with a 25 s
 * persistent keepalive a healthy tunnel re-handshakes roughly every 2 minutes.
 * A handshake older than this means we can no longer claim a working session.
 */
export const HANDSHAKE_FRESH_MS = 180_000;
/** A successful probe stops counting as evidence after this long. */
export const PROBE_FRESH_MS = 10 * 60_000;
/**
 * Consecutive unreachable probes after which we stop claiming a working tunnel,
 * without waiting for the 180 s handshake expiry. Two failures (~30 s apart)
 * avoid flapping on a single lost packet.
 */
export const PROBE_FAILS_FOR_RECONNECTING = 2;

export type PendingCommand = 'connect' | 'disconnect' | null;

/** Raw facts only. The user-facing phase is derived by `derivePhase`. */
export interface VpnState {
  lastSeq: number;
  status: TunnelStatus | null;
  hasCompleteProfile: boolean;
  pending: PendingCommand;
  commandError: VpnErrorCode | null;
  /** JS-observed time the tunnel was last seen transitioning to 'up'. */
  upSinceMs: number | null;
  lastHandshakeMs: number | null;
  probe: ProbeResult | null;
  /** Consecutive PROBE_UNREACHABLE results in this session. */
  probeFailures: number;
}

export type VpnEvent =
  | { type: 'profilesLoaded'; hasCompleteProfile: boolean }
  | { type: 'nativeStatus'; status: TunnelStatus; nowMs: number }
  | { type: 'commandStarted'; command: Exclude<PendingCommand, null> }
  | { type: 'commandSucceeded' }
  | { type: 'commandFailed'; code: VpnErrorCode }
  | { type: 'handshakeObserved'; lastHandshakeMs: number | null }
  | { type: 'probeCompleted'; result: ProbeResult };

export const initialVpnState: VpnState = {
  lastSeq: -1,
  status: null,
  hasCompleteProfile: false,
  pending: null,
  commandError: null,
  upSinceMs: null,
  lastHandshakeMs: null,
  probe: null,
  probeFailures: 0,
};

export function vpnReducer(state: VpnState, event: VpnEvent): VpnState {
  switch (event.type) {
    case 'profilesLoaded':
      return { ...state, hasCompleteProfile: event.hasCompleteProfile };

    case 'nativeStatus': {
      // Native events can race with getStatus() replies; never go backwards.
      if (event.status.seq <= state.lastSeq) {
        return state;
      }
      const wasUp = state.status?.tunnel === 'up';
      const isUp = event.status.tunnel === 'up';
      const profileChanged =
        state.status?.activeProfileId !== event.status.activeProfileId;
      const freshSession = isUp && (!wasUp || profileChanged);
      return {
        ...state,
        lastSeq: event.status.seq,
        status: event.status,
        upSinceMs: isUp ? (freshSession ? event.nowMs : state.upSinceMs) : null,
        // Evidence from a previous session must not leak into a new one.
        lastHandshakeMs: isUp && !freshSession ? state.lastHandshakeMs : null,
        probe: isUp && !freshSession ? state.probe : null,
        probeFailures: isUp && !freshSession ? state.probeFailures : 0,
      };
    }

    case 'commandStarted':
      return { ...state, pending: event.command, commandError: null };

    case 'commandSucceeded':
      return { ...state, pending: null };

    case 'commandFailed':
      return { ...state, pending: null, commandError: event.code };

    case 'handshakeObserved':
      if (state.status?.tunnel !== 'up') {
        return state;
      }
      return { ...state, lastHandshakeMs: event.lastHandshakeMs };

    case 'probeCompleted':
      if (state.status?.tunnel !== 'up') {
        return state;
      }
      return {
        ...state,
        probe: event.result,
        probeFailures:
          !event.result.ok && event.result.errorCode === 'PROBE_UNREACHABLE'
            ? state.probeFailures + 1
            : 0,
      };
  }
}

export function isHandshakeFresh(state: VpnState, nowMs: number): boolean {
  return (
    state.lastHandshakeMs !== null &&
    nowMs - state.lastHandshakeMs < HANDSHAKE_FRESH_MS
  );
}

export function isProbeValid(state: VpnState, nowMs: number): boolean {
  const { probe, upSinceMs } = state;
  return (
    probe !== null &&
    probe.ok &&
    upSinceMs !== null &&
    probe.checkedAtEpochMs >= upSinceMs &&
    nowMs - probe.checkedAtEpochMs < PROBE_FRESH_MS
  );
}

/** Returns the error that best explains the current state, if any. */
export function currentError(state: VpnState): VpnErrorCode | null {
  return state.commandError ?? state.status?.errorCode ?? null;
}

export function derivePhase(state: VpnState, nowMs: number): VpnPhase {
  const tunnel = state.status?.tunnel ?? 'down';

  if (tunnel === 'disconnecting' || state.pending === 'disconnect') {
    return 'disconnecting';
  }
  if (tunnel === 'connecting') {
    return 'connecting';
  }
  if (tunnel === 'up') {
    if (state.lastHandshakeMs === null) {
      // The OS tunnel exists but the server has not answered yet: not connected.
      return 'connecting';
    }
    if (
      !isHandshakeFresh(state, nowMs) ||
      state.probeFailures >= PROBE_FAILS_FOR_RECONNECTING ||
      // A probe answered from the wrong tunnel address is not a flaky network: traffic is
      // not going where we think. Do not wait for a second sample.
      (state.probe !== null && !state.probe.ok && state.probe.errorCode === 'PROBE_MISMATCH')
    ) {
      return 'reconnecting';
    }
    return isProbeValid(state, nowMs) ? 'verified' : 'connected';
  }

  // tunnel === 'down'
  if (state.pending === 'connect') {
    return 'connecting';
  }
  const error = currentError(state);
  if (error === 'PERMISSION_DENIED' || error === 'NOT_AUTHORIZED') {
    return 'permissionRequired';
  }
  if (!state.hasCompleteProfile) {
    return 'notConfigured';
  }
  if (error !== null) {
    return 'failed';
  }
  return 'disconnected';
}

/** Whether a connect action is allowed from this phase (prevents double-connect). */
export function canConnect(phase: VpnPhase): boolean {
  return (
    phase === 'disconnected' ||
    phase === 'failed' ||
    phase === 'permissionRequired'
  );
}

export function canDisconnect(phase: VpnPhase): boolean {
  return (
    phase === 'connecting' ||
    phase === 'connected' ||
    phase === 'verified' ||
    phase === 'reconnecting'
  );
}

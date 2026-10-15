/**
 * Connection Doctor: turns measured facts into an ordered list of checks and one
 * plain-language verdict. Pure and deterministic so every rule is unit-tested;
 * it never guesses — a fact it cannot observe is reported as "skip"/"warn".
 */
import { HANDSHAKE_FRESH_MS } from './stateMachine';
import type { NetworkReport, ProbeResult, TunnelState } from './types';

/** A tunnel up this long without any handshake means the server is not answering. */
export const NO_HANDSHAKE_GRACE_MS = 20_000;

export type DoctorCheckId =
  | 'profile'
  | 'network'
  | 'captivePortal'
  | 'otherVpn'
  | 'permission'
  | 'tunnel'
  | 'handshake'
  | 'probe';

export type DoctorStatus = 'pass' | 'fail' | 'warn' | 'skip';

export type DoctorFix =
  | 'addServer'
  | 'connect'
  | 'reconnect'
  | 'openVpnSettings'
  | 'loginToWifi'
  | 'enableStealth';

export interface DoctorCheck {
  id: DoctorCheckId;
  status: DoctorStatus;
  /** Variant key for the explanation text (see strings.doctor.checks). */
  reason: string;
  fix?: DoctorFix;
}

export interface DoctorInput {
  hasProfile: boolean;
  network: NetworkReport | null;
  tunnel: TunnelState;
  upSinceMs: number | null;
  lastHandshakeMs: number | null;
  probeOffered: boolean;
  probe: ProbeResult | null;
  nowMs: number;
  /** The server offers the blocking-resistant transport and it is not forced on yet. */
  stealthSuggestible?: boolean;
}

export interface DoctorResult {
  checks: DoctorCheck[];
  /** The check that best explains the problem, or null when everything passed. */
  culprit: DoctorCheck | null;
}

export function diagnose(input: DoctorInput): DoctorResult {
  const checks: DoctorCheck[] = [];
  const add = (c: DoctorCheck) => checks.push(c);
  const n = input.network;

  add(
    input.hasProfile
      ? { id: 'profile', status: 'pass', reason: 'ok' }
      : { id: 'profile', status: 'fail', reason: 'missing', fix: 'addServer' },
  );

  if (!n) {
    add({ id: 'network', status: 'warn', reason: 'unknown' });
  } else if (!n.hasNetwork) {
    add({ id: 'network', status: 'fail', reason: 'offline' });
  } else if (!n.validated && !n.captivePortal) {
    add({ id: 'network', status: 'warn', reason: 'notValidated' });
  } else {
    add({ id: 'network', status: 'pass', reason: n.transport });
  }

  if (n?.captivePortal) {
    add({ id: 'captivePortal', status: 'fail', reason: 'present', fix: 'loginToWifi' });
  } else {
    add({ id: 'captivePortal', status: n ? 'pass' : 'skip', reason: 'none' });
  }

  if (n?.otherVpn === 'yes') {
    add({ id: 'otherVpn', status: 'fail', reason: 'active', fix: 'openVpnSettings' });
  } else {
    add({ id: 'otherVpn', status: n?.otherVpn === 'no' ? 'pass' : 'skip', reason: 'none' });
  }

  if (!n) {
    add({ id: 'permission', status: 'skip', reason: 'unknown' });
  } else if (n.vpnPermission) {
    add({ id: 'permission', status: 'pass', reason: 'granted' });
  } else {
    add({ id: 'permission', status: 'fail', reason: 'missing', fix: 'connect' });
  }

  const up = input.tunnel === 'up';
  if (up) {
    add({ id: 'tunnel', status: 'pass', reason: 'up' });
  } else if (input.tunnel === 'connecting') {
    add({ id: 'tunnel', status: 'warn', reason: 'connecting' });
  } else {
    add({ id: 'tunnel', status: 'fail', reason: 'down', fix: input.hasProfile ? 'connect' : undefined });
  }

  if (!up) {
    add({ id: 'handshake', status: 'skip', reason: 'tunnelDown' });
  } else if (input.lastHandshakeMs !== null && input.nowMs - input.lastHandshakeMs < HANDSHAKE_FRESH_MS) {
    add({ id: 'handshake', status: 'pass', reason: 'fresh' });
  } else if (input.lastHandshakeMs === null) {
    const waitedLong = input.upSinceMs !== null && input.nowMs - input.upSinceMs >= NO_HANDSHAKE_GRACE_MS;
    add(
      waitedLong
        ? input.stealthSuggestible
          ? { id: 'handshake', status: 'fail', reason: 'neverStealth', fix: 'enableStealth' }
          : { id: 'handshake', status: 'fail', reason: 'never', fix: 'reconnect' }
        : { id: 'handshake', status: 'warn', reason: 'waiting' },
    );
  } else {
    add({ id: 'handshake', status: 'fail', reason: 'stale', fix: 'reconnect' });
  }

  if (!up) {
    add({ id: 'probe', status: 'skip', reason: 'tunnelDown' });
  } else if (!input.probeOffered) {
    add({ id: 'probe', status: 'skip', reason: 'notOffered' });
  } else if (input.probe?.ok) {
    add({ id: 'probe', status: 'pass', reason: 'ok' });
  } else if (input.probe?.errorCode === 'PROBE_MISMATCH') {
    add({ id: 'probe', status: 'fail', reason: 'mismatch', fix: 'reconnect' });
  } else if (input.probe) {
    add({ id: 'probe', status: 'fail', reason: 'unreachable', fix: 'reconnect' });
  } else {
    add({ id: 'probe', status: 'warn', reason: 'notRun' });
  }

  // Order of checks is the order of causes: the first failure explains the rest.
  const culprit = checks.find(c => c.status === 'fail') ?? checks.find(c => c.status === 'warn') ?? null;
  return { checks, culprit };
}

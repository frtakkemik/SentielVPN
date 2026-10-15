/**
 * On-device protection timeline (native HistoryStore). Pure summarisation, unit-tested.
 * Honesty rule: a session whose end the app could not observe (the process died) is not
 * counted as protected time — it is reported as a gap.
 */
export type HistoryEventType =
  | 'app_start'
  | 'up'
  | 'down_user'
  | 'down_external'
  | 'connect_failed'
  | 'verified'
  | 'unverified'
  | 'always_on';

export interface HistoryEvent {
  t: number;
  type: HistoryEventType;
  profileId: string;
  /** Transport label for 'up', error code for 'connect_failed'. */
  detail: string;
}

export interface HistorySession {
  start: number;
  /** null = still running (end = now) when ongoing, otherwise unknown. */
  end: number | null;
  ongoing: boolean;
  profileId: string;
  transport: string;
}

export interface HistorySummary {
  protectedMs: number;
  /** Drops the app did not ask for: revoked, taken over, stopped by the OS. */
  externalDrops: number;
  connectFailures: number;
  verificationLosses: number;
  /** Sessions whose end could not be observed (process died). */
  unknownGaps: number;
  transports: string[];
  sessions: HistorySession[];
}

export const HISTORY_EVENT_TYPES: readonly HistoryEventType[] = [
  'app_start',
  'up',
  'down_user',
  'down_external',
  'connect_failed',
  'verified',
  'unverified',
  'always_on',
];

export function summarizeHistory(
  events: HistoryEvent[],
  nowMs: number,
  windowMs: number,
  tunnelUpNow: boolean,
): HistorySummary {
  const from = nowMs - windowMs;
  const sorted = [...events].sort((a, b) => a.t - b.t);
  const sessions: HistorySession[] = [];
  let open: HistorySession | null = null;
  let externalDrops = 0;
  let connectFailures = 0;
  let verificationLosses = 0;

  const close = (end: number | null) => {
    if (open) {
      sessions.push({ ...open, end });
      open = null;
    }
  };

  for (const e of sorted) {
    const inWindow = e.t >= from;
    switch (e.type) {
      case 'up':
        close(e.t); // a new session replaces any running one (profile/transport switch)
        open = { start: e.t, end: null, ongoing: false, profileId: e.profileId, transport: e.detail };
        break;
      case 'down_user':
        close(e.t);
        break;
      case 'down_external':
        close(e.t);
        if (inWindow) {
          externalDrops++;
        }
        break;
      case 'app_start':
        close(null); // the previous process ended at a time we never saw
        break;
      case 'connect_failed':
        if (inWindow) {
          connectFailures++;
        }
        break;
      case 'unverified':
        if (inWindow) {
          verificationLosses++;
        }
        break;
      default:
        break;
    }
  }
  if (open) {
    const running: HistorySession = open;
    sessions.push(tunnelUpNow ? { ...running, end: nowMs, ongoing: true } : { ...running, end: null });
  }

  let protectedMs = 0;
  let unknownGaps = 0;
  const transports = new Set<string>();
  for (const s of sessions) {
    if (s.end === null) {
      if (s.start >= from) {
        unknownGaps++;
      }
      continue;
    }
    const overlap = Math.min(s.end, nowMs) - Math.max(s.start, from);
    if (overlap > 0) {
      protectedMs += overlap;
      if (s.transport) {
        transports.add(s.transport);
      }
    }
  }
  return {
    protectedMs,
    externalDrops,
    connectFailures,
    verificationLosses,
    unknownGaps,
    transports: [...transports],
    sessions,
  };
}

import { strings } from '../i18n';

/** Human-readable durations for measured intervals, in the active language. */
export function formatDuration(ms: number): string {
  const u = strings.units;
  const total = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  if (h > 0) {
    return u.hoursMinutes(h, pad(m));
  }
  if (m > 0) {
    return u.minutesSeconds(m, pad(s));
  }
  return u.seconds(s);
}

export function formatAgo(nowMs: number, thenMs: number | null): string | null {
  return thenMs === null ? null : strings.units.ago(formatDuration(nowMs - thenMs));
}

/** Human-readable Turkish durations for measured intervals. */
export function formatDuration(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  if (h > 0) {
    return `${h} sa ${pad(m)} dk`;
  }
  if (m > 0) {
    return `${m} dk ${pad(s)} sn`;
  }
  return `${s} sn`;
}

export function formatAgo(nowMs: number, thenMs: number | null): string | null {
  return thenMs === null ? null : `${formatDuration(nowMs - thenMs)} önce`;
}

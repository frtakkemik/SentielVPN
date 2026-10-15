import { summarizeHistory, type HistoryEvent, type HistoryEventType } from '../src/vpn/history';

const H = 3_600_000;
const NOW = 100 * H;
const ev = (hAgo: number, type: HistoryEventType, detail = ''): HistoryEvent => ({
  t: NOW - hAgo * H,
  type,
  profileId: 'p1',
  detail,
});
const day = (events: HistoryEvent[], up = false) => summarizeHistory(events, NOW, 24 * H, up);

describe('protection history', () => {
  it('sums closed sessions and an ongoing one', () => {
    const s = day([ev(10, 'up', 'WireGuard · UDP 51820'), ev(8, 'down_user'), ev(2, 'up', 'AmneziaWG · UDP 51821')], true);
    expect(s.protectedMs).toBe(4 * H);
    expect(s.transports.sort()).toEqual(['AmneziaWG · UDP 51821', 'WireGuard · UDP 51820']);
    expect(s.sessions.at(-1)).toMatchObject({ ongoing: true });
  });

  it('clips sessions to the window', () => {
    expect(day([ev(30, 'up'), ev(20, 'down_user')]).protectedMs).toBe(4 * H);
  });

  it('never counts a session whose end it did not see', () => {
    const s = day([ev(10, 'up'), ev(5, 'app_start'), ev(4, 'up'), ev(3, 'down_user')]);
    expect(s.protectedMs).toBe(1 * H);
    expect(s.unknownGaps).toBe(1);
    // Last session open but tunnel down now (process killed again): also a gap.
    expect(day([ev(2, 'up')], false)).toMatchObject({ protectedMs: 0, unknownGaps: 1 });
  });

  it('counts drops, failures and verification losses inside the window only', () => {
    const s = day([
      ev(30, 'down_external'),
      ev(10, 'up'),
      ev(9, 'unverified'),
      ev(8, 'down_external'),
      ev(7, 'connect_failed', 'TUNNEL_START_FAILED'),
    ]);
    expect(s).toMatchObject({ externalDrops: 1, connectFailures: 1, verificationLosses: 1, protectedMs: 2 * H });
  });

  it('treats a new "up" while up as a switch, not as overlap', () => {
    expect(day([ev(6, 'up'), ev(4, 'up'), ev(3, 'down_user')]).protectedMs).toBe(3 * H);
  });
});

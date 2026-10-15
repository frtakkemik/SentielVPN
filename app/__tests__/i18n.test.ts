import { en } from '../src/i18n/en';
import { tr } from '../src/i18n/tr';

/** Same keys, same array lengths, same value kinds — so no screen shows a missing string. */
function shape(v: unknown): unknown {
  if (Array.isArray(v)) {
    return v.map(shape);
  }
  if (v && typeof v === 'object') {
    return Object.fromEntries(Object.keys(v).sort().map(k => [k, shape((v as Record<string, unknown>)[k])]));
  }
  return typeof v;
}

describe('i18n', () => {
  it('English and Turkish dictionaries have the identical shape', () => {
    expect(shape(en)).toEqual(shape(tr));
  });

  it('has no empty strings except intentional blanks', () => {
    const empty: string[] = [];
    const walk = (v: unknown, path: string) => {
      if (typeof v === 'string' && v.trim() === '') {
        empty.push(path);
      } else if (v && typeof v === 'object') {
        Object.entries(v).forEach(([k, x]) => walk(x, `${path}.${k}`));
      }
    };
    walk(en, 'en');
    walk(tr, 'tr');
    // loginToWifi has no button: the OS shows its own sign-in notification.
    expect(empty.sort()).toEqual(['en.doctor.fixes.loginToWifi', 'tr.doctor.fixes.loginToWifi']);
  });

  it('formats durations in both languages', () => {
    expect(tr.units.minutesSeconds(2, '05')).toBe('2 dk 05 sn');
    expect(en.units.ago(en.units.seconds(4))).toBe('4 s ago');
  });
});

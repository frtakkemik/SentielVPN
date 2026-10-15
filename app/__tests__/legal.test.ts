import { releaseConfig } from '../src/config/release';
import { licenseData } from '../src/legal/licenses.generated';
import { privacyPolicy } from '../src/legal/privacyPolicy';
import { serverCommands } from '../src/screens/ServerGuideScreen';

declare const process: { env: Record<string, string | undefined> };

describe('licences', () => {
  it('every component has a non-empty licence text', () => {
    for (const c of licenseData.components) {
      expect(licenseData.texts[c.text]?.length ?? 0).toBeGreaterThan(500);
    }
  });

  it('notice-style licences carry a copyright line (in the text or the component)', () => {
    for (const c of licenseData.components.filter(x => ['MIT', 'BSD-3-Clause'].includes(x.license))) {
      const text = licenseData.texts[c.text] ?? '';
      expect(/copyright \(c\)|copyright ©|copyright 20\d\d|copyright \(C\)/i.test(text) || !!c.copyright).toBe(true);
    }
  });

  it('lists the tunnel engines on each platform', () => {
    const names = (p: 'android' | 'ios') => licenseData.components.filter(c => c.platforms.includes(p)).map(c => c.name);
    expect(names('android')).toEqual(expect.arrayContaining(['wireguard-go', 'amneziawg-go']));
    expect(names('ios')).toEqual(expect.arrayContaining(['WireGuardKit (wireguard-apple)']));
    expect(names('ios')).not.toContain('amneziawg-go');
  });
});

describe('privacy policy', () => {
  it('has the same sections in both languages', () => {
    expect(privacyPolicy.en.length).toBe(privacyPolicy.tr.length);
    privacyPolicy.en.forEach((s, i) => expect(s.body.length).toBe(privacyPolicy.tr[i]?.body.length));
  });
});

describe('server guide', () => {
  it('verifies the bundle checksum before unpacking it', () => {
    const lines = serverCommands('https://dl.example.net/sentinel/').split('\n');
    expect(lines[0]).toBe('curl -fsSLO https://dl.example.net/sentinel/sentinel-server-1.0.0.tar.gz');
    const check = lines.findIndex(l => l.startsWith('sha256sum -c'));
    const unpack = lines.findIndex(l => l.startsWith('tar xzf'));
    expect(check).toBeGreaterThan(-1);
    expect(unpack).toBeGreaterThan(check);
  });
});

// Release gate: `RELEASE=1 npx jest legal` must pass before a store build.
(process.env.RELEASE === '1' ? describe : describe.skip)('release configuration', () => {
  it('has every publisher value filled in', () => {
    expect(releaseConfig).toEqual({
      publisherName: expect.any(String),
      contactEmail: expect.stringMatching(/@/),
      privacyPolicyUrl: expect.stringMatching(/^https:\/\//),
      serverBundleBaseUrl: expect.stringMatching(/^https:\/\//),
    });
  });
});

import { docMatchesInvite, looksLikeInvite, parseInvite } from '../src/vpn/invite';
import { validateProvisioning } from '../src/vpn/provisioning';

// Shared vectors; Kotlin (InviteTest.kt) uses the same strings.
const SERVER = 'qX+gx4Iqh/F/DdfGbQdxuzs+oebBNiX3ipUksUNHA2s=';
const CLIENT = 'nB0/FogHW8iG2neVKbfmbCf8V5ATynwXaOKgvWGWzgE=';
const PIN = 'sha256/DTKKCSl1jdI6+guMPD/qmHp1antE0XGm0WxscvPORJs=';
const TOKEN = 'n2Zk3QeJ5x0b9WcY4lH7tP1sR8uV6aD2fG0hJ3kL5mN';
const base = {
  v: 1,
  type: 'invite',
  name: 'phone-1',
  enroll: '192.168.1.22:443',
  pin: PIN,
  serverPublicKey: SERVER,
  token: TOKEN,
};
const inv = (patch: Record<string, unknown> = {}) => JSON.stringify({ ...base, ...patch });

describe('invite', () => {
  it('accepts a valid invite (IPv4, hostname, IPv6 enroll address)', () => {
    const r = parseInvite(inv());
    expect(r.ok && r.invite).toMatchObject({
      name: 'phone-1',
      enroll: { host: '192.168.1.22', port: 443 },
      pinSha256: 'DTKKCSl1jdI6+guMPD/qmHp1antE0XGm0WxscvPORJs=',
    });
    expect(parseInvite(inv({ enroll: 'vpn.example.net:8443' })).ok).toBe(true);
    expect(parseInvite(inv({ enroll: '[2001:db8::1]:443' })).ok).toBe(true);
    expect(parseInvite(`${inv()}\n`).ok).toBe(true); // QR made from a file keeps its newline
  });

  it.each([
    ['wrong type', { type: 'doc' }],
    ['version', { v: 2 }],
    ['name with spaces', { name: 'My Phone' }],
    ['missing port', { enroll: '192.168.1.22' }],
    ['pin without algorithm', { pin: 'DTKKCSl1jdI6+guMPD/qmHp1antE0XGm0WxscvPORJs=' }],
    ['md5 pin', { pin: 'md5/abc' }],
    ['short token', { token: 'abc' }],
    ['token with padding', { token: `${TOKEN.slice(0, 42)}=` }],
    ['bad server key', { serverPublicKey: 'not-a-key' }],
  ])('rejects %s', (_label, patch) => {
    expect(parseInvite(inv(patch)).ok).toBe(false);
  });

  it('rejects oversize and non-JSON input', () => {
    expect(parseInvite(`${inv()}${' '.repeat(1100)}`).ok).toBe(false);
    expect(parseInvite('nope').ok).toBe(false);
  });

  it('tells invites and provisioning documents apart', () => {
    expect(looksLikeInvite(inv())).toBe(true);
    expect(looksLikeInvite('{"v":1,"endpoint":"x:1"}')).toBe(false);
    expect(looksLikeInvite('garbage')).toBe(false);
  });

  it('accepts only a returned document for the invited server', () => {
    const doc = (server: string, endpoint: string) => {
      const r = validateProvisioning(
        JSON.stringify({
          v: 1,
          endpoint,
          serverPublicKey: server,
          clientPublicKey: CLIENT,
          addresses: ['10.66.66.5/32', 'fd66:66:66::5/128'],
          dns: ['10.66.66.1'],
        }),
        CLIENT,
      );
      if (!r.ok) {
        throw new Error(r.issue);
      }
      return r.doc;
    };
    const r = parseInvite(inv());
    if (!r.ok) {
      throw new Error('invite');
    }
    expect(docMatchesInvite(doc(SERVER, '192.168.1.22:51820'), r.invite)).toBe(true);
    expect(docMatchesInvite(doc(CLIENT, '192.168.1.22:51820'), r.invite)).toBe(false); // other server key
    expect(docMatchesInvite(doc(SERVER, '203.0.113.9:51820'), r.invite)).toBe(false); // other host
  });
});

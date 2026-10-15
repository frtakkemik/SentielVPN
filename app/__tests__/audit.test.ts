import { auditScore, runAudit, type AuditInput } from '../src/vpn/audit';
import type { Diagnostics, Profile, SecurityReport } from '../src/vpn/types';

const report: SecurityReport = {
  tunnelIsDefault: 'yes',
  defaultRouteV4: 'yes',
  defaultRouteV6: 'yes',
  vpnDns: ['10.66.66.1'],
  privateDns: 'off',
  privateDnsServer: null,
  batteryUnrestricted: 'yes',
  wifiSecurity: 'secure',
  vendor: 'Google',
};
const diagnostics: Diagnostics = {
  tunnel: 'up',
  activeProfileId: 'p1',
  lastHandshakeEpochMs: 1,
  rxBytes: 0,
  txBytes: 0,
  alwaysOn: 'on',
  lockdown: 'on',
  backendVersion: '',
  transport: 'WireGuard · UDP 51820',
  platform: 'android',
};
const profile = { id: 'p1', dns: ['10.66.66.1'] } as Profile;
const probe = {
  ok: true,
  errorCode: null,
  clientTunnelIp: '10.66.66.5',
  serverEgressIpv4: null,
  serverEgressIpv6: null,
  rttMs: 20,
  checkedAtEpochMs: 1,
};
const base: AuditInput = { report, diagnostics, profile, tunnelUp: true, probe };
const audit = (patch: Partial<AuditInput> = {}, rep: Partial<SecurityReport> = {}) =>
  runAudit({ ...base, ...patch, report: { ...report, ...rep } });
const item = (items: ReturnType<typeof runAudit>, id: string) => items.find(i => i.id === id);

describe('security audit', () => {
  it('passes everything on a verified full tunnel with kill switch', () => {
    const items = audit();
    expect(items.every(i => i.status === 'pass')).toBe(true);
    expect(auditScore(items)).toMatchObject({ passed: items.length, worst: 'pass' });
  });

  it('flags a split tunnel and IPv6 bypass as leaks', () => {
    expect(item(audit({}, { defaultRouteV4: 'no' }), 'ipv4Route')).toMatchObject({ status: 'fail', reason: 'leak' });
    expect(item(audit({}, { defaultRouteV6: 'no' }), 'ipv6Route')).toMatchObject({ status: 'fail', reason: 'leak' });
  });

  it('flags DNS servers that are not the tunnel resolver', () => {
    expect(item(audit({}, { vpnDns: ['8.8.8.8'] }), 'dns')).toMatchObject({ status: 'fail', reason: 'foreign' });
    expect(item(audit({}, { vpnDns: [] }), 'dns')).toMatchObject({ status: 'fail', reason: 'none' });
  });

  it('warns about strict Private DNS bypassing the server resolver', () => {
    expect(item(audit({}, { privateDns: 'strict', privateDnsServer: 'dns.example' }), 'privateDns')).toMatchObject({
      status: 'warn',
      fix: 'openPrivateDnsSettings',
    });
  });

  it('grades the kill switch from the OS flags', () => {
    expect(item(audit({ diagnostics: { ...diagnostics, lockdown: 'off' } }), 'killSwitch')).toMatchObject({ status: 'warn' });
    expect(item(audit({ diagnostics: { ...diagnostics, alwaysOn: 'off', lockdown: 'off' } }), 'killSwitch')).toMatchObject({
      status: 'fail',
      fix: 'openVpnSettings',
    });
  });

  it('never claims what it cannot read', () => {
    const down = audit({ tunnelUp: false, probe: null, diagnostics: null }, { tunnelIsDefault: 'no' });
    expect(item(down, 'tunnel')).toMatchObject({ status: 'fail', fix: 'connect' });
    for (const id of ['ipv4Route', 'ipv6Route', 'dns']) {
      expect(item(down, id)?.status).toBe('unknown');
    }
    expect(item(down, 'killSwitch')?.status).toBe('unknown');
    const ios = audit({}, { batteryUnrestricted: 'unknown', privateDns: 'unknown', wifiSecurity: 'unknown' });
    expect(item(ios, 'battery')?.status).toBe('unknown');
    expect(auditScore(ios).passed).toBeLessThan(ios.length);
  });

  it('asks Xiaomi-family users to check autostart themselves', () => {
    expect(item(audit({}, { vendor: 'Xiaomi' }), 'autostart')).toMatchObject({ status: 'manual', fix: 'openAutostartSettings' });
    expect(item(audit(), 'autostart')).toBeUndefined();
  });

  it('warns on open Wi-Fi only while unprotected', () => {
    expect(item(audit({}, { wifiSecurity: 'open' }), 'wifi')).toMatchObject({ status: 'pass', reason: 'insecureProtected' });
    expect(item(audit({ tunnelUp: false, probe: null }, { wifiSecurity: 'open' }), 'wifi')).toMatchObject({
      status: 'warn',
      fix: 'connect',
    });
    expect(item(audit({}, { wifiSecurity: 'none' }), 'wifi')).toBeUndefined();
  });

  it('a verified tunnel that is not the default network is a failure', () => {
    expect(item(audit({}, { tunnelIsDefault: 'no' }), 'tunnel')).toMatchObject({ status: 'fail', reason: 'notDefault' });
  });
});

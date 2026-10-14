import { parseErrorCode, toVpnError, VpnError } from '../src/vpn/errors';
import {
  parseDiagnostics,
  parseProbeResult,
  parseProfile,
  parseTunnelStatus,
} from '../src/vpn/nativeGuards';
import { fingerprintKey, redact, REDACTED } from '../src/vpn/redact';

describe('error conversion', () => {
  it('keeps known codes and collapses unknown ones', () => {
    expect(parseErrorCode('')).toBeNull();
    expect(parseErrorCode('PERMISSION_DENIED')).toBe('PERMISSION_DENIED');
    expect(parseErrorCode('SOMETHING_NEW')).toBe('UNKNOWN');
  });

  it('converts native rejections and drops native messages', () => {
    const e = toVpnError({ code: 'DNS_RESOLUTION_FAILURE', message: 'host secret.internal failed' });
    expect(e).toBeInstanceOf(VpnError);
    expect(e.code).toBe('DNS_RESOLUTION_FAILURE');
    expect(e.message).not.toContain('secret.internal');
    expect(toVpnError(new Error('x')).code).toBe('UNKNOWN');
    expect(toVpnError('boom').code).toBe('UNKNOWN');
  });
});

describe('native payload guards', () => {
  it('parses a valid status and normalizes empty strings', () => {
    expect(parseTunnelStatus({ seq: 3, tunnel: 'up', activeProfileId: 'p1', errorCode: '' })).toEqual({
      seq: 3,
      tunnel: 'up',
      activeProfileId: 'p1',
      errorCode: null,
    });
  });

  it('rejects unknown tunnel states and malformed payloads', () => {
    expect(() => parseTunnelStatus({ seq: 1, tunnel: 'maybe', activeProfileId: '', errorCode: '' })).toThrow(VpnError);
    expect(() => parseTunnelStatus(null)).toThrow(VpnError);
    expect(() => parseTunnelStatus({ seq: '1', tunnel: 'up', activeProfileId: '', errorCode: '' })).toThrow(VpnError);
  });

  it('parses profiles strictly', () => {
    const raw = {
      id: 'p1',
      name: 'Test',
      publicKey: 'k',
      complete: true,
      endpoint: '',
      addresses: ['10.66.66.2/32'],
      dns: ['10.66.66.1'],
      ipv6Egress: false,
      hasProbe: true,
    };
    expect(parseProfile(raw).endpoint).toBeNull();
    expect(() => parseProfile({ ...raw, addresses: [1] })).toThrow(VpnError);
  });

  it('treats a zero handshake time as "no handshake"', () => {
    const d = parseDiagnostics({
      tunnel: 'up',
      activeProfileId: 'p1',
      lastHandshakeEpochMs: 0,
      rxBytes: 0,
      txBytes: 0,
      alwaysOn: 'weird',
      lockdown: 'on',
      backendVersion: '0.0.1',
      platform: 'android',
    });
    expect(d.lastHandshakeEpochMs).toBeNull();
    expect(d.alwaysOn).toBe('unknown');
    expect(d.lockdown).toBe('on');
  });

  it('forces an error code on failed probes', () => {
    const p = parseProbeResult({
      ok: false,
      errorCode: '',
      clientTunnelIp: '',
      serverEgressIpv4: '',
      serverEgressIpv6: '',
      rttMs: 12,
      checkedAtEpochMs: 1,
    });
    expect(p.errorCode).toBe('UNKNOWN');
    expect(p.rttMs).toBeNull();
  });
});

describe('redaction', () => {
  const key = 'BQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQU=';

  it('removes WireGuard keys, INI secrets, JSON secrets, bearer tokens', () => {
    const input = [
      `[Interface]\nPrivateKey = ${key}\nAddress = 10.0.0.2/32`,
      `PresharedKey=${key}`,
      `{"privateKey":"${key}","name":"ok"}`,
      'Authorization: Bearer abc.def.ghi',
      `private_key=${'ab'.repeat(32)}`,
      `peer ${key} done`,
    ].join('\n');
    const out = redact(input);
    expect(out).not.toContain(key);
    expect(out).not.toContain('abc.def.ghi');
    expect(out).not.toContain('ab'.repeat(32));
    expect(out).toContain('Address = 10.0.0.2/32');
    expect(out).toContain('"name":"ok"');
    expect(out).toContain(REDACTED);
  });

  it('fingerprints public keys', () => {
    expect(fingerprintKey(key)).toBe(`${key.slice(0, 6)}…`);
    expect(fingerprintKey('x')).toBe(REDACTED);
  });
});

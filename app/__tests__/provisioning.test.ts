import {
  isHostCidr,
  isIpv4,
  isIpv6,
  isPrivateIpv4,
  isWireGuardKey,
  parseHostPort,
  validateProvisioning,
} from '../src/vpn/provisioning';

// Structurally valid 32-byte keys (test values only, not real key material).
const SERVER_KEY = 'BwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwc=';
const CLIENT_KEY = 'CQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQk=';

const base = {
  v: 1,
  endpoint: 'vpn.example.net:51820',
  serverPublicKey: SERVER_KEY,
  clientPublicKey: CLIENT_KEY,
  addresses: ['10.66.66.2/32', 'fd66:66:66::2/128'],
  dns: ['10.66.66.1'],
  mtu: 1280,
  persistentKeepalive: 25,
  probe: '10.66.66.1:8787',
};

const doc = (patch: Record<string, unknown>) => JSON.stringify({ ...base, ...patch });

describe('primitive validators', () => {
  it('validates IPv4', () => {
    expect(isIpv4('10.0.0.1')).toBe(true);
    expect(isIpv4('255.255.255.255')).toBe(true);
    expect(isIpv4('256.0.0.1')).toBe(false);
    expect(isIpv4('01.0.0.1')).toBe(false);
    expect(isIpv4('1.2.3')).toBe(false);
  });

  it('validates IPv6', () => {
    expect(isIpv6('::1')).toBe(true);
    expect(isIpv6('fd66:66:66::2')).toBe(true);
    expect(isIpv6('2001:db8:0:0:0:0:0:1')).toBe(true);
    expect(isIpv6('2001:db8::1::2')).toBe(false);
    expect(isIpv6('2001:db8:0:0:0:0:0:0:1')).toBe(false);
    expect(isIpv6('gggg::1')).toBe(false);
  });

  it('validates WireGuard keys', () => {
    expect(isWireGuardKey(SERVER_KEY)).toBe(true);
    expect(isWireGuardKey(SERVER_KEY.slice(1))).toBe(false);
    expect(isWireGuardKey('AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA==')).toBe(false); // 31 bytes
  });

  it('parses endpoints', () => {
    expect(parseHostPort('vpn.example.net:51820')).toEqual({ host: 'vpn.example.net', port: 51820, kind: 'hostname' });
    expect(parseHostPort('[2001:db8::1]:51820')?.kind).toBe('ipv6');
    expect(parseHostPort('203.0.113.1:0')).toBeNull();
    expect(parseHostPort('203.0.113.1:70000')).toBeNull();
    expect(parseHostPort('bad host:51820')).toBeNull();
    expect(parseHostPort('host;rm -rf:51820')).toBeNull();
  });

  it('requires host-only CIDRs', () => {
    expect(isHostCidr('10.66.66.2/32')).toBe(true);
    expect(isHostCidr('10.66.66.0/24')).toBe(false);
    expect(isHostCidr('fd66::2/128')).toBe(true);
    expect(isHostCidr('fd66::2/64')).toBe(false);
  });

  it('accepts only private probe addresses', () => {
    expect(isPrivateIpv4('10.66.66.1')).toBe(true);
    expect(isPrivateIpv4('172.20.0.1')).toBe(true);
    expect(isPrivateIpv4('192.168.1.1')).toBe(true);
    expect(isPrivateIpv4('172.32.0.1')).toBe(false);
    expect(isPrivateIpv4('8.8.8.8')).toBe(false);
  });
});

describe('validateProvisioning', () => {
  it('accepts a valid document and applies defaults', () => {
    const rest: Record<string, unknown> = { ...base };
    delete rest.mtu;
    delete rest.persistentKeepalive;
    const r = validateProvisioning(JSON.stringify(rest), CLIENT_KEY);
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.doc.mtu).toBe(1280);
      expect(r.doc.persistentKeepalive).toBe(25);
      expect(r.doc.probe).toEqual({ host: '10.66.66.1', port: 8787 });
      expect(r.doc.ipv6Egress).toBe(false);
      expect(r.doc.altPorts).toEqual([]);
    }
  });

  it.each([
    ['NOT_JSON', 'not json'],
    ['NOT_JSON', '[]'],
    ['UNSUPPORTED_VERSION', doc({ v: 2 })],
    ['BAD_ENDPOINT', doc({ endpoint: 'nope' })],
    ['BAD_SERVER_KEY', doc({ serverPublicKey: 'abc' })],
    ['BAD_CLIENT_KEY', doc({ clientPublicKey: 'abc' })],
    ['CLIENT_KEY_MISMATCH', doc({ clientPublicKey: SERVER_KEY })],
    ['BAD_ADDRESSES', doc({ addresses: [] })],
    ['BAD_ADDRESSES', doc({ addresses: ['fd66::2/128'] })],
    ['BAD_ADDRESSES', doc({ addresses: ['10.66.66.2/32'] })],
    ['BAD_ADDRESSES', doc({ ipv6Egress: 'yes' })],
    ['BAD_ADDRESSES', doc({ addresses: ['10.66.66.0/24'] })],
    ['BAD_ADDRESSES', doc({ addresses: ['10.0.0.2/32', '10.0.0.3/32'] })],
    ['BAD_DNS', doc({ dns: ['dns.google'] })],
    ['BAD_DNS', doc({ dns: [] })],
    ['BAD_MTU', doc({ mtu: 9000 })],
    ['BAD_KEEPALIVE', doc({ persistentKeepalive: -1 })],
    ['BAD_PROBE', doc({ probe: '8.8.8.8:80' })],
    ['BAD_PROBE', doc({ probe: 'probe.example.net:80' })],
    ['BAD_ALT_PORTS', doc({ altPorts: [443, 443] })],
    ['BAD_ALT_PORTS', doc({ altPorts: [51820] })],
    ['BAD_ALT_PORTS', doc({ altPorts: [1, 2, 3, 4] })],
    ['BAD_ALT_PORTS', doc({ altPorts: [70000] })],
    ['BAD_ALT_PORTS', doc({ altPorts: '443' })],
  ])('rejects with %s', (issue, text) => {
    const r = validateProvisioning(text, CLIENT_KEY);
    expect(r).toEqual({ ok: false, issue });
  });

  describe('cross-platform agreement (mirrored in ProvisioningTest.kt)', () => {
    it('treats whole-number floats as integers', () => {
      const r = validateProvisioning(doc({ mtu: 1280.0, v: 1.0 }), CLIENT_KEY);
      expect(r.ok).toBe(true);
      expect(validateProvisioning(doc({ mtu: 1280.5 }), CLIENT_KEY)).toEqual({ ok: false, issue: 'BAD_MTU' });
    });
    it('rejects trailing input, accepts trailing whitespace', () => {
      expect(validateProvisioning(doc({}) + ' garbage', CLIENT_KEY)).toEqual({ ok: false, issue: 'NOT_JSON' });
      expect(validateProvisioning(doc({}) + '}', CLIENT_KEY)).toEqual({ ok: false, issue: 'NOT_JSON' });
      expect(validateProvisioning(doc({}) + '\n  ', CLIENT_KEY).ok).toBe(true);
    });
    it('rejects trailing newlines in host:port and fullwidth hex', () => {
      expect(validateProvisioning(doc({ endpoint: 'vpn.example.net:51820\n' }), CLIENT_KEY)).toEqual({ ok: false, issue: 'BAD_ENDPOINT' });
      expect(validateProvisioning(doc({ probe: '10.66.66.1:8787\n' }), CLIENT_KEY)).toEqual({ ok: false, issue: 'BAD_PROBE' });
      expect(
        validateProvisioning(doc({ addresses: ['10.66.66.2/32', 'ｆd66::2/128'] }), CLIENT_KEY),
      ).toEqual({ ok: false, issue: 'BAD_ADDRESSES' });
    });
  });

  it('accepts alternate ports', () => {
    const r = validateProvisioning(doc({ altPorts: [443, 8443] }), CLIENT_KEY);
    expect(r.ok && r.doc.altPorts).toEqual([443, 8443]);
  });

  it('rejects oversized input before parsing', () => {
    expect(validateProvisioning(' '.repeat(5000), CLIENT_KEY)).toEqual({ ok: false, issue: 'TOO_LARGE' });
  });

  it('ignores any attempt to supply AllowedIPs or keys', () => {
    const r = validateProvisioning(
      doc({ allowedIps: ['1.2.3.4/32'], privateKey: SERVER_KEY }),
      CLIENT_KEY,
    );
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(Object.keys(r.doc)).not.toContain('allowedIps');
      expect(Object.keys(r.doc)).not.toContain('privateKey');
    }
  });
});

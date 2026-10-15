/**
 * Security audit: one-tap check of the things that silently undo a VPN on a phone.
 * Pure and deterministic (unit-tested). Every input is read from the device itself
 * (routing table, VPN network DNS, OS settings) — nothing is sent to a third party, and
 * anything the OS does not expose is reported as "unknown", never as passed.
 */
import type { Diagnostics, ProbeResult, Profile, SecurityReport } from './types';

export type AuditId =
  | 'tunnel'
  | 'ipv4Route'
  | 'ipv6Route'
  | 'dns'
  | 'privateDns'
  | 'killSwitch'
  | 'battery'
  | 'autostart'
  | 'wifi';

export type AuditStatus = 'pass' | 'warn' | 'fail' | 'unknown' | 'manual';

export type AuditFix =
  | 'connect'
  | 'openVpnSettings'
  | 'openBatterySettings'
  | 'openPrivateDnsSettings'
  | 'openAutostartSettings';

export interface AuditItem {
  id: AuditId;
  status: AuditStatus;
  /** Variant key for the explanation text (strings.audit.reasons[id][reason]). */
  reason: string;
  fix?: AuditFix;
}

export interface AuditInput {
  report: SecurityReport;
  diagnostics: Diagnostics | null;
  /** Profile of the running tunnel (its DNS list is what the tunnel should use). */
  profile: Profile | null;
  tunnelUp: boolean;
  probe: ProbeResult | null;
}

/** Vendors whose battery managers are known to kill background VPNs unless allowed to autostart. */
const AGGRESSIVE_VENDORS = ['xiaomi', 'redmi', 'poco', 'huawei', 'honor', 'oppo', 'realme', 'vivo', 'oneplus'];

export function runAudit(input: AuditInput): AuditItem[] {
  const { report, diagnostics: d, profile, tunnelUp, probe } = input;
  const items: AuditItem[] = [];
  const add = (i: AuditItem) => items.push(i);

  if (!tunnelUp) {
    add({ id: 'tunnel', status: 'fail', reason: 'down', fix: 'connect' });
  } else if (report.tunnelIsDefault === 'yes' && probe?.ok) {
    add({ id: 'tunnel', status: 'pass', reason: 'verified' });
  } else if (report.tunnelIsDefault === 'no') {
    add({ id: 'tunnel', status: 'fail', reason: 'notDefault' });
  } else {
    add({ id: 'tunnel', status: 'warn', reason: 'notVerified' });
  }

  // Routing and DNS can only be inspected while the tunnel exists.
  const routeItem = (id: 'ipv4Route' | 'ipv6Route', v: SecurityReport['defaultRouteV4']) =>
    add(
      !tunnelUp
        ? { id, status: 'unknown', reason: 'tunnelDown' }
        : v === 'yes'
          ? { id, status: 'pass', reason: 'full' }
          : v === 'no'
            ? { id, status: 'fail', reason: 'leak' }
            : { id, status: 'unknown', reason: 'unreadable' },
    );
  routeItem('ipv4Route', report.defaultRouteV4);
  routeItem('ipv6Route', report.defaultRouteV6);

  if (!tunnelUp) {
    add({ id: 'dns', status: 'unknown', reason: 'tunnelDown' });
  } else if (report.vpnDns === null) {
    add({ id: 'dns', status: 'unknown', reason: 'unreadable' });
  } else if (report.vpnDns.length === 0) {
    add({ id: 'dns', status: 'fail', reason: 'none' });
  } else if (profile && report.vpnDns.every(s => profile.dns.includes(s))) {
    add({ id: 'dns', status: 'pass', reason: 'tunnel' });
  } else {
    add({ id: 'dns', status: 'fail', reason: 'foreign' });
  }

  if (report.privateDns === 'strict') {
    // Not a leak (it still travels inside the tunnel), but your server's resolver is bypassed
    // and the DoT provider sees every name you look up.
    add({ id: 'privateDns', status: 'warn', reason: 'strict', fix: 'openPrivateDnsSettings' });
  } else if (report.privateDns === 'unknown') {
    add({ id: 'privateDns', status: 'unknown', reason: 'unreadable' });
  } else {
    add({ id: 'privateDns', status: 'pass', reason: report.privateDns });
  }

  const alwaysOn = d?.alwaysOn ?? 'unknown';
  const lockdown = d?.lockdown ?? 'unknown';
  if (alwaysOn === 'on' && lockdown === 'on') {
    add({ id: 'killSwitch', status: 'pass', reason: 'on' });
  } else if (alwaysOn === 'on') {
    add({ id: 'killSwitch', status: 'warn', reason: 'noLockdown', fix: 'openVpnSettings' });
  } else if (alwaysOn === 'off') {
    add({ id: 'killSwitch', status: 'fail', reason: 'off', fix: 'openVpnSettings' });
  } else {
    add({ id: 'killSwitch', status: 'unknown', reason: 'unknown', fix: 'openVpnSettings' });
  }

  add(
    report.batteryUnrestricted === 'yes'
      ? { id: 'battery', status: 'pass', reason: 'unrestricted' }
      : report.batteryUnrestricted === 'no'
        ? { id: 'battery', status: 'warn', reason: 'optimized', fix: 'openBatterySettings' }
        : { id: 'battery', status: 'unknown', reason: 'unknown' },
  );

  if (AGGRESSIVE_VENDORS.some(v => report.vendor.toLowerCase().includes(v))) {
    // The OS offers no API to read this switch, so it can only be checked by the user.
    add({ id: 'autostart', status: 'manual', reason: 'vendor', fix: 'openAutostartSettings' });
  }

  switch (report.wifiSecurity) {
    case 'open':
    case 'wep':
      add({ id: 'wifi', status: tunnelUp && probe?.ok ? 'pass' : 'warn', reason: tunnelUp && probe?.ok ? 'insecureProtected' : 'insecure', fix: tunnelUp ? undefined : 'connect' });
      break;
    case 'secure':
      add({ id: 'wifi', status: 'pass', reason: 'secure' });
      break;
    case 'none':
      break; // not on Wi-Fi: nothing to say
    default:
      add({ id: 'wifi', status: 'unknown', reason: 'unknown' });
  }

  return items;
}

export function auditScore(items: AuditItem[]): { passed: number; total: number; worst: AuditStatus } {
  const rank: Record<AuditStatus, number> = { fail: 4, warn: 3, manual: 2, unknown: 1, pass: 0 };
  const worst = items.reduce<AuditStatus>((w, i) => (rank[i.status] > rank[w] ? i.status : w), 'pass');
  // "Unknown" and "manual" are not counted as passed: we only count what we measured.
  return { passed: items.filter(i => i.status === 'pass').length, total: items.length, worst };
}

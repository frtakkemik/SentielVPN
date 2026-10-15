/** Raw tunnel state as reported by the native layer (validated). */
export type TunnelState = 'down' | 'connecting' | 'up' | 'disconnecting';

/** User-facing connection phase, derived — never set directly by UI actions. */
export type VpnPhase =
  | 'notConfigured'
  | 'disconnected'
  | 'permissionRequired'
  | 'connecting'
  | 'connected'
  | 'verified'
  | 'reconnecting'
  | 'disconnecting'
  | 'failed';

export type VpnErrorCode =
  | 'PERMISSION_DENIED'
  | 'NOT_AUTHORIZED'
  | 'PROFILE_NOT_FOUND'
  | 'PROFILE_INCOMPLETE'
  | 'INVALID_CONFIG'
  | 'KEY_STORE_ERROR'
  | 'DNS_RESOLUTION_FAILURE'
  | 'TUNNEL_START_FAILED'
  | 'TUNNEL_STOPPED_EXTERNALLY'
  | 'NETWORK_UNAVAILABLE'
  | 'PROBE_UNREACHABLE'
  | 'PROBE_MISMATCH'
  | 'PROBE_NOT_CONFIGURED'
  | 'NATIVE_UNAVAILABLE'
  | 'SCAN_CANCELLED'
  | 'CAMERA_PERMISSION_DENIED'
  | 'CAMERA_UNAVAILABLE'
  | 'INVITE_INVALID'
  | 'ENROLL_REJECTED'
  | 'ENROLL_UNREACHABLE'
  | 'ENROLL_PIN_MISMATCH'
  | 'ENROLL_MISMATCH'
  | 'UNKNOWN';

export interface TunnelStatus {
  seq: number;
  tunnel: TunnelState;
  activeProfileId: string | null;
  errorCode: VpnErrorCode | null;
}

export interface Profile {
  id: string;
  name: string;
  publicKey: string;
  complete: boolean;
  endpoint: string | null;
  addresses: string[];
  dns: string[];
  ipv6Egress: boolean;
  hasProbe: boolean;
  hasStealth: boolean;
  selected: boolean;
  transportMode: TransportMode;
}

export type TransportMode = 'auto' | 'stealth';

export type OsToggle = 'on' | 'off' | 'unknown';

export interface Diagnostics {
  tunnel: TunnelState;
  activeProfileId: string | null;
  lastHandshakeEpochMs: number | null;
  rxBytes: number;
  txBytes: number;
  alwaysOn: OsToggle;
  lockdown: OsToggle;
  backendVersion: string;
  transport: string | null;
  platform: 'android' | 'ios';
}

export interface NetworkReport {
  hasNetwork: boolean;
  validated: boolean;
  captivePortal: boolean;
  transport: 'wifi' | 'cellular' | 'ethernet' | 'other' | 'none';
  otherVpn: 'yes' | 'no' | 'unknown';
  vpnPermission: boolean;
}

export interface ProbeResult {
  ok: boolean;
  errorCode: VpnErrorCode | null;
  clientTunnelIp: string | null;
  serverEgressIpv4: string | null;
  serverEgressIpv6: string | null;
  rttMs: number | null;
  checkedAtEpochMs: number;
}

/**
 * TurboModule contract between the React Native UI and the native VPN layer.
 *
 * Security boundary: nothing in this file may carry private keys, preshared keys
 * or full WireGuard configurations. JS only ever sees profile metadata, public
 * keys, tunnel state and measured diagnostics. Native code is the source of truth
 * and validates every input it receives from JS.
 *
 * Codegen note: optional/nullable values are encoded as '' (strings) or 0
 * (numbers) because they cross into Kotlin/ObjC++ as plain maps; the JS side
 * validates and normalizes them in `src/vpn/nativeGuards.ts`.
 */
import type { CodegenTypes, TurboModule } from 'react-native';
import { TurboModuleRegistry } from 'react-native';

export type NativeTunnelStatus = {
  /** Monotonic per-process sequence number; lets JS drop stale events. */
  seq: number;
  /** 'down' | 'connecting' | 'up' | 'disconnecting' */
  tunnel: string;
  /** Profile id of the active/target tunnel, '' when none. */
  activeProfileId: string;
  /** Stable machine-readable error code, '' when none. */
  errorCode: string;
};

export type NativeProfile = {
  id: string;
  name: string;
  /** Client public key (safe to display and copy). */
  publicKey: string;
  /** false until the server provisioning data has been imported. */
  complete: boolean;
  /** 'host:port', '' for drafts. */
  endpoint: string;
  addresses: string[];
  dns: string[];
  ipv6Egress: boolean;
  /** true when the server advertised an in-tunnel verification probe. */
  hasProbe: boolean;
  /** true when the server offers the blocking-resistant (AmneziaWG) transport on this platform. */
  hasStealth: boolean;
  /** The profile the user last chose (persisted natively; also used by always-on/auto-resume). */
  selected: boolean;
  /** 'auto' (WireGuard first, obfuscated fallback) | 'stealth' (obfuscated only). */
  transportMode: string;
};

export type NativeDiagnostics = {
  tunnel: string;
  activeProfileId: string;
  /** Epoch ms of the last completed WireGuard handshake, 0 if none yet. */
  lastHandshakeEpochMs: number;
  rxBytes: number;
  txBytes: number;
  /** 'on' | 'off' | 'unknown' — OS always-on VPN for this app. */
  alwaysOn: string;
  /** 'on' | 'off' | 'unknown' — OS "block connections without VPN". */
  lockdown: string;
  backendVersion: string;
  /** Active transport, e.g. 'WireGuard · UDP 443'; '' when down. */
  transport: string;
  /** 'android' | 'ios' */
  platform: string;
};

export type NativeProbeResult = {
  ok: boolean;
  /** Stable error code when ok is false, '' otherwise. */
  errorCode: string;
  /** Tunnel IPv4 the server saw this request coming from. */
  clientTunnelIp: string;
  /** Public egress IPv4 the *server* reports for itself ('' if not configured). */
  serverEgressIpv4: string;
  serverEgressIpv6: string;
  /** Round-trip time of the probe through the tunnel, measured natively. */
  rttMs: number;
  checkedAtEpochMs: number;
};

/** Facts about the device's networks for the Connection Doctor. No identifiers (SSID, IPs) included. */
/** Read from the device itself; tri-state strings are 'yes' | 'no' | 'unknown'. */
export type NativeSecurityReport = {
  /** The system default network is a VPN (ours when our tunnel is up). */
  tunnelIsDefault: string;
  /** The VPN network routes 0.0.0.0/0 and ::/0 (full tunnel). */
  defaultRouteV4: string;
  defaultRouteV6: string;
  /** DNS servers of the VPN network; vpnDnsKnown=false when there is none to read. */
  vpnDns: string[];
  vpnDnsKnown: boolean;
  /** 'off' | 'opportunistic' | 'strict' | 'unknown' (Android Private DNS). */
  privateDns: string;
  privateDnsServer: string;
  /** Exempt from battery optimisation. */
  batteryUnrestricted: string;
  /** Underlying Wi-Fi: 'open' | 'wep' | 'secure' | 'none' (not on Wi-Fi) | 'unknown'. */
  wifiSecurity: string;
  vendor: string;
};

export type NativeHistoryEvent = {
  t: number;
  /** See HistoryStore.TYPES / src/vpn/history.ts. */
  type: string;
  profileId: string;
  detail: string;
};

export type NativeHistory = {
  enabled: boolean;
  /** false where the platform does not implement the timeline yet (iOS). */
  supported: boolean;
  events: NativeHistoryEvent[];
};

export type NativeWifiGuard = {
  /** Needs Android 12+ (link-layer security type); false on iOS. */
  supported: boolean;
  enabled: boolean;
  notificationsAllowed: boolean;
};

export type NativeNetworkReport = {
  /** A non-VPN network with INTERNET capability exists. */
  hasNetwork: boolean;
  /** The OS validated that network (it reached the internet). */
  validated: boolean;
  /** The OS detected a captive portal (login page) on that network. */
  captivePortal: boolean;
  /** 'wifi' | 'cellular' | 'ethernet' | 'other' | 'none' */
  transport: string;
  /** Another VPN app's network is active while our tunnel is down ('unknown' where not detectable). */
  otherVpn: string;
  /** The OS VPN permission/configuration is in place for this app. */
  vpnPermission: boolean;
};

export interface Spec extends TurboModule {
  readonly onStatusChanged: CodegenTypes.EventEmitter<NativeTunnelStatus>;

  getStatus(): Promise<NativeTunnelStatus>;
  listProfiles(): Promise<NativeProfile[]>;
  /** Generates a new key pair natively and returns a draft profile (public key only). */
  createDraftProfile(name: string): Promise<NativeProfile>;
  /** Imports server provisioning JSON (contains no secrets) into a draft. */
  completeProfile(id: string, provisioningJson: string): Promise<NativeProfile>;
  deleteProfile(id: string): Promise<void>;
  /** Persists the user's server choice; only complete profiles can be selected. */
  selectProfile(id: string): Promise<void>;
  /**
   * Creates a profile from a one-time invite: generates the key pair natively, sends only
   * the PUBLIC key to the server's enrollment service over pinned TLS, validates and stores
   * the returned document. On any failure nothing is left behind.
   */
  enrollWithInvite(inviteJson: string, name: string): Promise<NativeProfile>;

  /** Resolves true when the OS VPN permission is (or becomes) granted. */
  requestPermission(): Promise<boolean>;
  connect(profileId: string): Promise<void>;
  disconnect(): Promise<void>;

  getDiagnostics(): Promise<NativeDiagnostics>;
  runTunnelProbe(): Promise<NativeProbeResult>;
  openSystemVpnSettings(): void;
  /** Copies a profile's PUBLIC key; native looks it up so JS cannot misuse this as a generic clipboard writer. */
  copyPublicKey(profileId: string): Promise<void>;

  /**
   * Opens the native camera scanner and resolves with the decoded QR text.
   * Used for provisioning documents, which contain only public data. Rejects with
   * SCAN_CANCELLED / CAMERA_PERMISSION_DENIED / CAMERA_UNAVAILABLE.
   */
  scanQrCode(): Promise<string>;

  getNetworkReport(): Promise<NativeNetworkReport>;
  getSecurityReport(): Promise<NativeSecurityReport>;
  /** On-device protection timeline (never transmitted; 7 days). */
  getHistory(): Promise<NativeHistory>;
  /** UI-observed events only: 'verified' | 'unverified'. */
  recordHistoryEvent(type: string, profileId: string): void;
  setHistoryEnabled(enabled: boolean): Promise<void>;
  clearHistory(): Promise<void>;
  /** Untrusted Wi-Fi alert (opt-in). */
  getWifiGuard(): Promise<NativeWifiGuard>;
  setWifiGuard(enabled: boolean): Promise<void>;
  /** 'battery' | 'privateDns' | 'autostart' | 'notifications' | 'appDetails' */
  openSystemSettings(page: string): void;
  setTransportMode(profileId: string, mode: string): Promise<void>;

  getPrivacyAccepted(): Promise<boolean>;
  setPrivacyAccepted(accepted: boolean): Promise<void>;
}

export default TurboModuleRegistry.get<Spec>('SentinelVpn');

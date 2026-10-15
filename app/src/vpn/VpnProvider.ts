import NativeSentinelVpn, {
  type Spec,
} from '../native/NativeSentinelVpn';
import { toVpnError, VpnError } from './errors';
import {
  parseDiagnostics,
  parseNetworkReport,
  parseProbeResult,
  parseProfile,
  parseTunnelStatus,
} from './nativeGuards';
import type { Diagnostics, NetworkReport, ProbeResult, Profile, TransportMode, TunnelStatus } from './types';

export interface Unsubscribe {
  (): void;
}

/** Platform-agnostic VPN contract consumed by the UI. No secrets cross it. */
export interface VpnProvider {
  readonly available: boolean;
  getStatus(): Promise<TunnelStatus>;
  onStatus(listener: (status: TunnelStatus) => void): Unsubscribe;
  listProfiles(): Promise<Profile[]>;
  createDraftProfile(name: string): Promise<Profile>;
  completeProfile(id: string, provisioningJson: string): Promise<Profile>;
  deleteProfile(id: string): Promise<void>;
  selectProfile(id: string): Promise<void>;
  enrollWithInvite(inviteJson: string, name: string): Promise<Profile>;
  requestPermission(): Promise<boolean>;
  connect(profileId: string): Promise<void>;
  disconnect(): Promise<void>;
  getDiagnostics(): Promise<Diagnostics>;
  runTunnelProbe(): Promise<ProbeResult>;
  openSystemVpnSettings(): void;
  copyPublicKey(profileId: string): Promise<void>;
  scanQrCode(): Promise<string>;
  getNetworkReport(): Promise<NetworkReport>;
  setTransportMode(profileId: string, mode: TransportMode): Promise<void>;
  getPrivacyAccepted(): Promise<boolean>;
  setPrivacyAccepted(accepted: boolean): Promise<void>;
}

/** Wraps a native promise so every rejection becomes a typed VpnError. */
async function call<T>(fn: () => Promise<T>): Promise<T> {
  try {
    return await fn();
  } catch (e) {
    throw toVpnError(e);
  }
}

export class NativeVpnProvider implements VpnProvider {
  readonly available = true;

  constructor(private readonly native: Spec) {}

  getStatus() {
    return call(async () => parseTunnelStatus(await this.native.getStatus()));
  }

  onStatus(listener: (status: TunnelStatus) => void): Unsubscribe {
    const sub = this.native.onStatusChanged(raw => {
      try {
        listener(parseTunnelStatus(raw));
      } catch {
        // A malformed event is dropped; the next getStatus() poll resynchronizes.
      }
    });
    return () => sub.remove();
  }

  listProfiles() {
    return call(async () => (await this.native.listProfiles()).map(parseProfile));
  }

  createDraftProfile(name: string) {
    return call(async () => parseProfile(await this.native.createDraftProfile(name)));
  }

  completeProfile(id: string, provisioningJson: string) {
    return call(async () =>
      parseProfile(await this.native.completeProfile(id, provisioningJson)),
    );
  }

  deleteProfile(id: string) {
    return call(() => this.native.deleteProfile(id));
  }

  selectProfile(id: string) {
    return call(() => this.native.selectProfile(id));
  }

  enrollWithInvite(inviteJson: string, name: string) {
    return call(async () => parseProfile(await this.native.enrollWithInvite(inviteJson, name)));
  }

  requestPermission() {
    return call(() => this.native.requestPermission());
  }

  connect(profileId: string) {
    return call(() => this.native.connect(profileId));
  }

  disconnect() {
    return call(() => this.native.disconnect());
  }

  getDiagnostics() {
    return call(async () => parseDiagnostics(await this.native.getDiagnostics()));
  }

  runTunnelProbe() {
    return call(async () => parseProbeResult(await this.native.runTunnelProbe()));
  }

  openSystemVpnSettings() {
    this.native.openSystemVpnSettings();
  }

  copyPublicKey(profileId: string) {
    return call(() => this.native.copyPublicKey(profileId));
  }

  getNetworkReport() {
    return call(async () => parseNetworkReport(await this.native.getNetworkReport()));
  }

  setTransportMode(profileId: string, mode: TransportMode) {
    return call(() => this.native.setTransportMode(profileId, mode));
  }

  scanQrCode() {
    return call(async () => {
      const text = await this.native.scanQrCode();
      if (typeof text !== 'string') {
        throw new VpnError('UNKNOWN', 'scanner returned a non-string');
      }
      return text;
    });
  }

  getPrivacyAccepted() {
    return call(() => this.native.getPrivacyAccepted());
  }

  setPrivacyAccepted(accepted: boolean) {
    return call(() => this.native.setPrivacyAccepted(accepted));
  }
}

/**
 * Used when the native module is missing (unsupported platform, broken build,
 * Jest). Every operation fails explicitly; nothing pretends to connect.
 */
export class UnavailableVpnProvider implements VpnProvider {
  readonly available = false;
  private fail(): Promise<never> {
    return Promise.reject(new VpnError('NATIVE_UNAVAILABLE'));
  }
  getStatus() {
    return Promise.resolve<TunnelStatus>({
      seq: 0,
      tunnel: 'down',
      activeProfileId: null,
      errorCode: 'NATIVE_UNAVAILABLE',
    });
  }
  onStatus(): Unsubscribe {
    return () => {};
  }
  listProfiles() {
    return Promise.resolve<Profile[]>([]);
  }
  createDraftProfile() {
    return this.fail();
  }
  completeProfile() {
    return this.fail();
  }
  selectProfile() {
    return this.fail();
  }
  enrollWithInvite() {
    return this.fail();
  }
  deleteProfile() {
    return this.fail();
  }
  requestPermission() {
    return this.fail();
  }
  connect() {
    return this.fail();
  }
  disconnect() {
    return this.fail();
  }
  getDiagnostics() {
    return this.fail();
  }
  runTunnelProbe() {
    return this.fail();
  }
  openSystemVpnSettings() {}
  copyPublicKey() {
    return this.fail();
  }
  scanQrCode() {
    return this.fail();
  }
  getNetworkReport() {
    return this.fail();
  }
  setTransportMode() {
    return this.fail();
  }
  getPrivacyAccepted() {
    return Promise.resolve(false);
  }
  setPrivacyAccepted() {
    return this.fail();
  }
}

export function createVpnProvider(): VpnProvider {
  return NativeSentinelVpn
    ? new NativeVpnProvider(NativeSentinelVpn)
    : new UnavailableVpnProvider();
}

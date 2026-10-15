import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
} from 'react';
import { AppState } from 'react-native';
import { toVpnError } from './errors';
import { safeLog } from './redact';
import {
  canConnect,
  canDisconnect,
  currentError,
  derivePhase,
  initialVpnState,
  isHandshakeFresh,
  vpnReducer,
  type VpnState,
} from './stateMachine';
import type {
  Diagnostics,
  HistoryData,
  NetworkReport,
  ProbeResult,
  Profile,
  SecurityReport,
  SystemSettingsPage,
  TransportMode,
  VpnErrorCode,
  VpnPhase,
  WifiGuardState,
} from './types';
import type { VpnProvider } from './VpnProvider';

const DIAGNOSTICS_POLL_MS = 2_000;
/** Background re-verification interval. */
const PROBE_INTERVAL_MS = 5 * 60_000;
/**
 * While the user is looking at the app, probe often enough to notice a dead
 * server in ~1 minute instead of waiting for the 180 s handshake expiry.
 * Foreground-only to keep battery and traffic cost negligible.
 */
const LIVENESS_PROBE_MS = 30_000;

export interface VpnContextValue {
  available: boolean;
  phase: VpnPhase;
  state: VpnState;
  error: VpnErrorCode | null;
  profiles: Profile[];
  selectedProfile: Profile | null;
  diagnostics: Diagnostics | null;
  nowMs: number;
  selectProfile(id: string): void;
  connect(): Promise<void>;
  disconnect(): Promise<void>;
  /** Tears the tunnel down and brings it up again with the same profile. */
  reconnect(): Promise<void>;
  runProbe(): Promise<ProbeResult | null>;
  refreshProfiles(): Promise<Profile[]>;
  createDraftProfile(name: string): Promise<Profile>;
  enrollWithInvite(inviteJson: string, name: string): Promise<Profile>;
  completeProfile(id: string, json: string): Promise<Profile>;
  deleteProfile(id: string): Promise<void>;
  openSystemVpnSettings(): void;
  copyPublicKey(profileId: string): Promise<void>;
  scanQrCode(): Promise<string>;
  getNetworkReport(): Promise<NetworkReport>;
  getSecurityReport(): Promise<SecurityReport>;
  getHistory(): Promise<HistoryData>;
  setHistoryEnabled(enabled: boolean): Promise<void>;
  clearHistory(): Promise<void>;
  getWifiGuard(): Promise<WifiGuardState>;
  setWifiGuard(enabled: boolean): Promise<void>;
  openSystemSettings(page: SystemSettingsPage): void;
  setTransportMode(profileId: string, mode: TransportMode): Promise<void>;
}

const VpnContext = createContext<VpnContextValue | null>(null);

export function VpnProviderRoot({
  provider,
  children,
}: {
  provider: VpnProvider;
  children: React.ReactNode;
}) {
  const [state, dispatch] = useReducer(vpnReducer, initialVpnState);
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [diagnostics, setDiagnostics] = useState<Diagnostics | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [appActive, setAppActive] = useState(AppState.currentState === 'active');

  const mounted = useRef(true);
  const commandInFlight = useRef(false);
  const probeInFlight = useRef(false);
  const lastProbeAt = useRef(0);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const refreshProfiles = useCallback(async () => {
    const list = await provider.listProfiles();
    if (mounted.current) {
      setProfiles(list);
      dispatch({ type: 'profilesLoaded', hasCompleteProfile: list.some(p => p.complete) });
    }
    return list;
  }, [provider]);

  const resync = useCallback(async () => {
    try {
      const status = await provider.getStatus();
      if (mounted.current) {
        dispatch({ type: 'nativeStatus', status, nowMs: Date.now() });
      }
      await refreshProfiles();
    } catch (e) {
      safeLog('resync failed', toVpnError(e).code);
    }
  }, [provider, refreshProfiles]);

  // Subscribe before the first getStatus(): the seq guard drops whichever is older.
  useEffect(() => {
    const unsubscribe = provider.onStatus(status => {
      if (mounted.current) {
        dispatch({ type: 'nativeStatus', status, nowMs: Date.now() });
      }
    });
    resync();
    const appStateSub = AppState.addEventListener('change', next => {
      setAppActive(next === 'active');
      // The tunnel lives in native code and may have changed while we were backgrounded.
      if (next === 'active') {
        resync();
      }
    });
    return () => {
      unsubscribe();
      appStateSub.remove();
    };
  }, [provider, resync]);

  const tunnelUp = state.status?.tunnel === 'up';
  const activeProfileId = state.status?.activeProfileId ?? null;
  const activeProfile = profiles.find(p => p.id === activeProfileId) ?? null;

  // Identifies the current tunnel session; read after an await to detect a reconnect.
  const sessionKey = `${activeProfileId ?? ''}@${state.upSinceMs ?? ''}`;
  const sessionRef = useRef(sessionKey);
  sessionRef.current = sessionKey;

  const runProbe = useCallback(async (): Promise<ProbeResult | null> => {
    if (probeInFlight.current) {
      return null;
    }
    probeInFlight.current = true;
    const startedAt = Date.now();
    const sessionAtStart = sessionRef.current;
    lastProbeAt.current = startedAt;
    // A probe that outlives its session must not count as (or block) evidence for the next one.
    const stillSameSession = () => mounted.current && sessionRef.current === sessionAtStart;
    try {
      const result = await provider.runTunnelProbe();
      if (stillSameSession()) {
        dispatch({ type: 'probeCompleted', result });
        return result;
      }
      lastProbeAt.current = 0;
      return null;
    } catch (e) {
      const failed: ProbeResult = {
        ok: false,
        errorCode: toVpnError(e).code,
        clientTunnelIp: null,
        serverEgressIpv4: null,
        serverEgressIpv6: null,
        rttMs: null,
        checkedAtEpochMs: startedAt,
      };
      if (stillSameSession()) {
        dispatch({ type: 'probeCompleted', result: failed });
        return failed;
      }
      lastProbeAt.current = 0;
      return null;
    } finally {
      probeInFlight.current = false;
    }
  }, [provider]);

  // While the tunnel is up, poll real native counters/handshake and keep the clock moving
  // so freshness-based phases (connected → reconnecting) update without user action.
  useEffect(() => {
    if (!tunnelUp) {
      setDiagnostics(null);
      return;
    }
    let cancelled = false;
    const tick = async () => {
      try {
        const d = await provider.getDiagnostics();
        if (cancelled || !mounted.current) {
          return;
        }
        setDiagnostics(d);
        setNowMs(Date.now());
        dispatch({ type: 'handshakeObserved', lastHandshakeMs: d.lastHandshakeEpochMs });
      } catch (e) {
        safeLog('diagnostics failed', toVpnError(e).code);
      }
    };
    tick();
    const id = setInterval(tick, DIAGNOSTICS_POLL_MS);
    return () => {
      cancelled = true;
      clearInterval(id);
    };
  }, [provider, tunnelUp]);

  // Probe automatically once a fresh handshake exists, then periodically.
  const handshakeFresh = isHandshakeFresh(state, nowMs);
  const probeSupported = activeProfile?.hasProbe ?? false;
  const probeIsCurrent =
    state.probe !== null &&
    state.upSinceMs !== null &&
    state.probe.checkedAtEpochMs >= state.upSinceMs;
  useEffect(() => {
    if (!tunnelUp || !handshakeFresh || !probeSupported) {
      return;
    }
    const interval = appActive ? LIVENESS_PROBE_MS : PROBE_INTERVAL_MS;
    if (!probeIsCurrent || nowMs - lastProbeAt.current > interval) {
      runProbe();
    }
  }, [tunnelUp, handshakeFresh, probeSupported, probeIsCurrent, nowMs, runProbe, appActive]);

  const phase = derivePhase(state, nowMs);

  // Only the UI knows when verification is gained or lost; record exactly those transitions.
  const lastVerified = useRef(false);
  const historyProfileId = state.status?.activeProfileId ?? '';
  useEffect(() => {
    const verified = phase === 'verified';
    if (verified && !lastVerified.current) {
      provider.recordHistoryEvent('verified', historyProfileId);
    } else if (!verified && lastVerified.current && phase === 'reconnecting') {
      provider.recordHistoryEvent('unverified', historyProfileId);
    }
    lastVerified.current = verified;
  }, [phase, provider, historyProfileId]);

  const selectedProfile =
    profiles.find(p => p.id === (activeProfileId ?? selectedId) && p.complete) ??
    profiles.find(p => p.selected && p.complete) ??
    profiles.find(p => p.complete) ??
    null;

  const connect = useCallback(async () => {
    if (commandInFlight.current || !canConnect(phase) || !selectedProfile) {
      return;
    }
    commandInFlight.current = true;
    dispatch({ type: 'commandStarted', command: 'connect' });
    try {
      const granted = await provider.requestPermission();
      if (!granted) {
        dispatch({ type: 'commandFailed', code: 'PERMISSION_DENIED' });
        return;
      }
      await provider.connect(selectedProfile.id);
      dispatch({ type: 'commandSucceeded' });
    } catch (e) {
      dispatch({ type: 'commandFailed', code: toVpnError(e).code });
    } finally {
      commandInFlight.current = false;
      setNowMs(Date.now());
    }
  }, [phase, provider, selectedProfile]);

  const disconnect = useCallback(async () => {
    if (commandInFlight.current || !canDisconnect(phase)) {
      return;
    }
    commandInFlight.current = true;
    dispatch({ type: 'commandStarted', command: 'disconnect' });
    try {
      await provider.disconnect();
      dispatch({ type: 'commandSucceeded' });
    } catch (e) {
      dispatch({ type: 'commandFailed', code: toVpnError(e).code });
    } finally {
      commandInFlight.current = false;
    }
  }, [phase, provider]);

  const reconnect = useCallback(async () => {
    const profile = selectedProfile;
    if (commandInFlight.current || !profile) {
      return;
    }
    commandInFlight.current = true;
    dispatch({ type: 'commandStarted', command: 'connect' });
    try {
      if (state.status?.tunnel !== 'down') {
        await provider.disconnect();
      }
      const granted = await provider.requestPermission();
      if (!granted) {
        dispatch({ type: 'commandFailed', code: 'PERMISSION_DENIED' });
        return;
      }
      await provider.connect(profile.id);
      dispatch({ type: 'commandSucceeded' });
    } catch (e) {
      dispatch({ type: 'commandFailed', code: toVpnError(e).code });
    } finally {
      commandInFlight.current = false;
      setNowMs(Date.now());
    }
  }, [provider, selectedProfile, state.status?.tunnel]);

  const enrollWithInvite = useCallback(
    async (inviteJson: string, name: string) => {
      const p = await provider.enrollWithInvite(inviteJson, name);
      await refreshProfiles();
      setSelectedId(p.id);
      return p;
    },
    [provider, refreshProfiles],
  );

  const createDraftProfile = useCallback(
    async (name: string) => {
      const p = await provider.createDraftProfile(name);
      await refreshProfiles();
      return p;
    },
    [provider, refreshProfiles],
  );

  const completeProfile = useCallback(
    async (id: string, json: string) => {
      const p = await provider.completeProfile(id, json);
      await refreshProfiles();
      setSelectedId(p.id);
      return p;
    },
    [provider, refreshProfiles],
  );

  const selectProfile = useCallback(
    (id: string) => {
      setSelectedId(id);
      // Persist natively so the choice survives restarts; the in-memory choice still applies if it fails.
      provider.selectProfile(id).catch(() => {});
    },
    [provider],
  );

  const deleteProfile = useCallback(
    async (id: string) => {
      await provider.deleteProfile(id);
      await refreshProfiles();
    },
    [provider, refreshProfiles],
  );

  const value = useMemo<VpnContextValue>(
    () => ({
      available: provider.available,
      phase,
      state,
      error: currentError(state),
      profiles,
      selectedProfile,
      diagnostics,
      nowMs,
      selectProfile,
      connect,
      disconnect,
      reconnect,
      runProbe,
      refreshProfiles,
      createDraftProfile,
      enrollWithInvite,
      completeProfile,
      deleteProfile,
      openSystemVpnSettings: () => provider.openSystemVpnSettings(),
      copyPublicKey: (id: string) => provider.copyPublicKey(id),
      scanQrCode: () => provider.scanQrCode(),
      getNetworkReport: () => provider.getNetworkReport(),
      getSecurityReport: () => provider.getSecurityReport(),
      getHistory: () => provider.getHistory(),
      setHistoryEnabled: (enabled: boolean) => provider.setHistoryEnabled(enabled),
      clearHistory: () => provider.clearHistory(),
      getWifiGuard: () => provider.getWifiGuard(),
      setWifiGuard: (enabled: boolean) => provider.setWifiGuard(enabled),
      openSystemSettings: (page: SystemSettingsPage) => provider.openSystemSettings(page),
      setTransportMode: async (id: string, mode: TransportMode) => {
        await provider.setTransportMode(id, mode);
        await refreshProfiles();
      },
    }),
    [
      provider,
      phase,
      state,
      profiles,
      selectedProfile,
      diagnostics,
      nowMs,
      selectProfile,
      connect,
      disconnect,
      reconnect,
      runProbe,
      refreshProfiles,
      createDraftProfile,
      enrollWithInvite,
      completeProfile,
      deleteProfile,
    ],
  );

  return <VpnContext.Provider value={value}>{children}</VpnContext.Provider>;
}

export function useVpn(): VpnContextValue {
  const ctx = useContext(VpnContext);
  if (!ctx) {
    throw new Error('useVpn must be used inside VpnProviderRoot');
  }
  return ctx;
}

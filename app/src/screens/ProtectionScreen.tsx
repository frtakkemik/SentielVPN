import React from 'react';
import { Platform } from 'react-native';
import { strings } from '../i18n';
import { Body, Button, Card, CheckRow, Screen, SectionTitle, type CheckStatus } from '../ui/components';
import { HANDSHAKE_FRESH_MS, isProbeValid } from '../vpn/stateMachine';
import type { OsToggle } from '../vpn/types';
import { useVpn } from '../vpn/VpnContext';

const t = strings.protection;

export function relativeAge(nowMs: number, thenMs: number | null): string {
  if (thenMs === null) {
    return t.never;
  }
  const s = Math.max(0, Math.round((nowMs - thenMs) / 1000));
  return s < 120 ? t.secondsAgo(s) : t.minutesAgo(Math.round(s / 60));
}

function toggleText(v: OsToggle): string {
  return v === 'on' ? t.on : v === 'off' ? t.off : t.unknown;
}

function toggleStatus(v: OsToggle): CheckStatus {
  return v === 'on' ? 'pass' : v === 'off' ? 'fail' : 'unknown';
}

export function ProtectionScreen() {
  const vpn = useVpn();
  const { diagnostics: d, state, nowMs } = vpn;
  const up = state.status?.tunnel === 'up';
  const profile = vpn.profiles.find(p => p.id === state.status?.activeProfileId) ?? null;
  const probe = state.probe;
  const probeValid = isProbeValid(state, nowMs);

  const handshakeStatus: CheckStatus =
    state.lastHandshakeMs === null
      ? 'unknown'
      : nowMs - state.lastHandshakeMs < HANDSHAKE_FRESH_MS
        ? 'pass'
        : 'fail';

  const probeValue = !profile?.hasProbe
    ? strings.errors.PROBE_NOT_CONFIGURED
    : probe === null
      ? t.notVerified
      : probe.ok
        ? `${t.pass} · ${probe.clientTunnelIp ?? ''} · ${relativeAge(nowMs, probe.checkedAtEpochMs)}`
        : `${t.fail} · ${strings.errors[probe.errorCode ?? 'UNKNOWN']}`;

  return (
    <Screen title={t.title}>
      <Body muted>{t.intro}</Body>

      <Card>
        <CheckRow
          label={t.tunnel}
          value={strings.phase[vpn.phase]}
          status={up ? 'pass' : 'info'}
        />
        {up ? (
          <>
            <CheckRow
              label={t.handshake}
              value={relativeAge(nowMs, state.lastHandshakeMs)}
              status={handshakeStatus}
            />
            <CheckRow
              label={t.probe}
              value={probeValue}
              status={probeValid ? 'pass' : probe && !probe.ok ? 'fail' : 'unknown'}
            />
            {probe?.ok && probe.rttMs !== null ? (
              <CheckRow label={t.rtt} value={strings.units.ms(probe.rttMs)} status="info" />
            ) : null}
            {probe?.ok && probe.serverEgressIpv4 ? (
              <CheckRow
                label={t.serverEgress}
                value={[probe.serverEgressIpv4, probe.serverEgressIpv6].filter(Boolean).join(' · ')}
                status="info"
                note={t.egressNote}
              />
            ) : null}
            {d ? (
              <CheckRow
                label={t.traffic}
                value={`↓ ${strings.units.bytes(d.rxBytes)} · ↑ ${strings.units.bytes(d.txBytes)}`}
                status="info"
              />
            ) : null}
            {profile ? (
              <>
                <CheckRow
                  label={t.ipv6}
                  value={profile.ipv6Egress ? strings.servers.ipv6Yes : strings.servers.ipv6No}
                  status="info"
                />
                <CheckRow label={t.dns} value={profile.dns.join(', ')} status="info" />
              </>
            ) : null}
            {profile?.hasProbe ? (
              <Button label={strings.actions.runCheck} kind="secondary" onPress={vpn.runProbe} />
            ) : null}
          </>
        ) : (
          <Body muted>{t.notConnected}</Body>
        )}
      </Card>

      <Card>
        <SectionTitle>{t.killSwitchTitle}</SectionTitle>
        <Body muted>{Platform.OS === 'ios' ? t.killSwitchIos : t.killSwitchAndroid}</Body>
        {d && Platform.OS === 'android' ? (
          <>
            <CheckRow label={t.alwaysOn} value={toggleText(d.alwaysOn)} status={toggleStatus(d.alwaysOn)} />
            <CheckRow label={t.lockdown} value={toggleText(d.lockdown)} status={toggleStatus(d.lockdown)} />
          </>
        ) : null}
        {Platform.OS === 'android' ? (
          <Button label={strings.actions.openVpnSettings} kind="secondary" onPress={vpn.openSystemVpnSettings} />
        ) : null}
      </Card>

      {d ? (
        <Card>
          <CheckRow label={t.backend} value={d.backendVersion} status="info" />
        </Card>
      ) : null}
    </Screen>
  );
}

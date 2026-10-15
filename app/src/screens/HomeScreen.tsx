import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { strings } from '../i18n';
import { Button, Card, Notice, Screen, StatusPill } from '../ui/components';
import { formatAgo, formatDuration } from '../ui/format';
import { Icon, type IconName } from '../ui/icons';
import { PowerButton } from '../ui/PowerButton';
import { colors, font, phaseTone, radius, spacing, toneColor, type Tone } from '../ui/theme';
import { canConnect, canDisconnect, isHandshakeFresh, isProbeValid } from '../vpn/stateMachine';
import { useVpn } from '../vpn/VpnContext';

const t = strings.home;

function ProofChip({ icon, label, value, tone }: { icon: IconName; label: string; value: string; tone: Tone }) {
  return (
    <View style={styles.chip} accessible accessibilityLabel={`${label}: ${value}`}>
      <Icon name={icon} size={18} color={toneColor(tone)} />
      <Text style={styles.chipLabel}>{label}</Text>
      <Text style={[styles.chipValue, { color: toneColor(tone) }]} numberOfLines={1}>
        {value}
      </Text>
    </View>
  );
}

export function HomeScreen({ onOpenProtection, onOpenServers, onOpenDoctor, onOpenAudit }: {
  onOpenProtection: () => void;
  onOpenServers: () => void;
  onOpenDoctor: () => void;
  onOpenAudit?: () => void;
}) {
  const vpn = useVpn();
  const { phase, error, selectedProfile, state, nowMs, diagnostics } = vpn;
  const tone = phaseTone(phase);
  const up = state.status?.tunnel === 'up';

  const onPower = () => {
    if (phase === 'notConfigured') {
      onOpenServers();
    } else if (canDisconnect(phase)) {
      vpn.disconnect();
    } else {
      vpn.connect();
    }
  };
  const powerLabel = canDisconnect(phase)
    ? phase === 'connecting'
      ? t.tapToCancel
      : t.tapToDisconnect
    : phase === 'notConfigured'
      ? strings.actions.addServer
      : t.tapToConnect;
  const powerDisabled =
    phase === 'disconnecting' || (!canDisconnect(phase) && phase !== 'notConfigured' && (!canConnect(phase) || !selectedProfile));

  // Live evidence, straight from measured state (see stateMachine.ts).
  const handshakeAgo = formatAgo(nowMs, state.lastHandshakeMs);
  const handshakeFresh = isHandshakeFresh(state, nowMs);
  const probeValid = isProbeValid(state, nowMs);
  const probe = state.probe;
  const probeValue = !up
    ? t.off
    : !selectedProfile?.hasProbe
      ? t.notOffered
      : probeValid
        ? t.passed
        : probe && !probe.ok
          ? t.failed
          : t.waiting;
  const probeTone: Tone = !up ? 'neutral' : probeValid ? 'accent' : probe && !probe.ok ? 'danger' : 'warning';

  return (
    <Screen
      title={strings.appName}
      right={<StatusPill label={strings.phase[phase]} tone={tone} />}>
      {!vpn.available ? <Notice tone="danger" text={t.unavailable} /> : null}

      <View style={styles.hero}>
        <PowerButton phase={phase} label={powerLabel} disabled={powerDisabled} onPress={onPower} />
        <Text style={[styles.phaseTitle, { color: toneColor(tone) }]} accessibilityLiveRegion="polite">
          {strings.phase[phase]}
        </Text>
        <Text style={styles.phaseDetail}>{strings.phaseDetail[phase]}</Text>
        {!powerDisabled ? <Text style={styles.hint}>{powerLabel}</Text> : null}
      </View>

      {error && (phase === 'failed' || phase === 'permissionRequired') ? (
        <Notice tone="danger" text={strings.errors[error]} />
      ) : null}

      {phase === 'failed' || phase === 'reconnecting' || phase === 'permissionRequired' ? (
        <Button label={strings.doctor.title} icon="alert" kind="secondary" onPress={onOpenDoctor} />
      ) : null}

      {phase === 'notConfigured' ? (
        <Card>
          <Text style={styles.body}>{t.addServerHint}</Text>
          <Button label={strings.actions.addServer} icon="plus" onPress={onOpenServers} />
        </Card>
      ) : (
        <>
          <Pressable onPress={onOpenProtection} accessibilityRole="button" accessibilityLabel={strings.home.protectionLink}>
            <Card>
              <View style={styles.cardHeader}>
                <Text style={styles.cardTitle}>{t.proofTitle}</Text>
                <Icon name="chevronRight" size={18} color={colors.textSubtle} />
              </View>
              <View style={styles.chips}>
                <ProofChip icon="lock" label={t.proofTunnel} value={up ? t.on : t.off} tone={up ? 'accent' : 'neutral'} />
                <ProofChip
                  icon="clock"
                  label={t.proofHandshake}
                  value={up ? handshakeAgo ?? t.waiting : t.off}
                  tone={!up ? 'neutral' : handshakeFresh ? 'accent' : 'warning'}
                />
                <ProofChip icon="shieldCheck" label={t.proofProbe} value={probeValue} tone={probeTone} />
              </View>
              <Text style={styles.caption}>{t.proofHint}</Text>
            </Card>
          </Pressable>

          <Pressable onPress={onOpenServers} accessibilityRole="button" accessibilityLabel={t.manageServers}>
            <Card style={styles.serverCard}>
              <View style={styles.serverIcon}>
                <Icon name="server" size={22} color={colors.text} />
              </View>
              <View style={styles.serverText}>
                <Text style={styles.serverName}>{selectedProfile?.name ?? t.noServer}</Text>
                <Text style={styles.serverSub}>
                  {up && diagnostics?.transport
                    ? `${t.ownServer} · ${diagnostics.transport}`
                    : selectedProfile?.endpoint
                      ? `${t.ownServer} · ${selectedProfile.endpoint}`
                      : t.ownServer}
                </Text>
              </View>
              <Icon name="chevronRight" size={18} color={colors.textSubtle} />
            </Card>
          </Pressable>

          {up && state.upSinceMs !== null ? (
            <Card style={styles.statsRow}>
              <View style={styles.stat}>
                <Text style={styles.statLabel}>{t.session}</Text>
                <Text style={styles.statValue}>{formatDuration(nowMs - state.upSinceMs)}</Text>
              </View>
              {probeValid && probe?.rttMs != null ? (
                <View style={styles.stat}>
                  <Text style={styles.statLabel}>{t.latency}</Text>
                  <Text style={styles.statValue}>{strings.units.ms(probe.rttMs)}</Text>
                </View>
              ) : null}
              {diagnostics ? (
                <View style={styles.stat}>
                  <Text style={styles.statLabel}>↓ / ↑</Text>
                  <Text style={styles.statValue}>
                    {strings.units.bytes(diagnostics.rxBytes)} / {strings.units.bytes(diagnostics.txBytes)}
                  </Text>
                </View>
              ) : null}
            </Card>
          ) : null}

          {phase !== 'failed' && phase !== 'reconnecting' && phase !== 'permissionRequired' ? (
            <Button label={strings.doctor.entry} kind="ghost" onPress={onOpenDoctor} />
          ) : null}
          {onOpenAudit ? <Button label={strings.audit.entry} icon="shieldCheck" kind="secondary" onPress={onOpenAudit} /> : null}
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  hero: { alignItems: 'center', paddingVertical: spacing.lg, gap: spacing.sm },
  phaseTitle: { fontSize: font.headline, fontWeight: '800', marginTop: spacing.md, textAlign: 'center' },
  phaseDetail: { color: colors.textMuted, fontSize: font.body, lineHeight: 22, textAlign: 'center', paddingHorizontal: spacing.md },
  hint: { color: colors.textSubtle, fontSize: font.small, marginTop: spacing.xs },
  body: { color: colors.textMuted, fontSize: font.body, lineHeight: 22 },
  cardHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  cardTitle: { color: colors.text, fontSize: font.bodyLarge, fontWeight: '700' },
  chips: { flexDirection: 'row', gap: spacing.sm },
  chip: {
    flex: 1,
    backgroundColor: colors.bgElevated,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
    gap: spacing.xs,
  },
  chipLabel: { color: colors.textMuted, fontSize: font.caption },
  chipValue: { fontSize: font.small, fontWeight: '700' },
  caption: { color: colors.textSubtle, fontSize: font.caption },
  serverCard: { flexDirection: 'row', alignItems: 'center' },
  serverIcon: {
    width: 44,
    height: 44,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceRaised,
    alignItems: 'center',
    justifyContent: 'center',
  },
  serverText: { flex: 1 },
  serverName: { color: colors.text, fontSize: font.bodyLarge, fontWeight: '700' },
  serverSub: { color: colors.textMuted, fontSize: font.small, marginTop: 2 },
  statsRow: { flexDirection: 'row', justifyContent: 'space-between' },
  stat: { gap: 2, flexShrink: 1 },
  statLabel: { color: colors.textSubtle, fontSize: font.caption },
  statValue: { color: colors.text, fontSize: font.body, fontWeight: '700' },
});

import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { strings } from '../i18n';
import { Body, Button, Card, Notice, Screen } from '../ui/components';
import { colors, font, phaseColor, spacing } from '../ui/theme';
import { canConnect, canDisconnect } from '../vpn/stateMachine';
import { useVpn } from '../vpn/VpnContext';

export function HomeScreen({ onOpenProtection, onOpenServers }: {
  onOpenProtection: () => void;
  onOpenServers: () => void;
}) {
  const vpn = useVpn();
  const { phase, error, selectedProfile } = vpn;
  const color = phaseColor(phase);
  const busy = phase === 'connecting' || phase === 'disconnecting';

  return (
    <Screen title={strings.appName}>
      {!vpn.available ? <Notice tone="danger" text={strings.home.unavailable} /> : null}

      <Card style={styles.statusCard}>
        <View
          style={[styles.statusRing, { borderColor: color }]}
          accessible
          accessibilityRole="text"
          accessibilityLabel={strings.phase[phase]}>
          <View style={[styles.statusCore, { backgroundColor: color }]} />
        </View>
        <Text style={[styles.statusText, { color }]} accessibilityLiveRegion="polite">
          {strings.phase[phase]}
        </Text>
        <Body muted>{strings.phaseDetail[phase]}</Body>
      </Card>

      <Card>
        <Text style={styles.label}>{strings.home.selectedServer}</Text>
        <Text style={styles.server}>
          {selectedProfile ? selectedProfile.name : strings.home.noServer}
        </Text>
        {selectedProfile?.endpoint ? <Body muted>{selectedProfile.endpoint}</Body> : null}
      </Card>

      {error && (phase === 'failed' || phase === 'permissionRequired') ? (
        <Notice tone="danger" text={strings.errors[error]} />
      ) : null}

      {phase === 'notConfigured' ? (
        <Button label={strings.actions.addServer} onPress={onOpenServers} />
      ) : canDisconnect(phase) || phase === 'disconnecting' ? (
        <Button
          label={strings.actions.disconnect}
          kind="secondary"
          onPress={vpn.disconnect}
          busy={phase === 'disconnecting'}
        />
      ) : (
        <Button
          label={strings.actions.connect}
          onPress={vpn.connect}
          disabled={!canConnect(phase) || !selectedProfile}
          busy={busy}
        />
      )}

      <Button label={strings.home.protectionLink} kind="secondary" onPress={onOpenProtection} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  statusCard: { alignItems: 'center', paddingVertical: spacing.xxl },
  statusRing: {
    width: 120,
    height: 120,
    borderRadius: 60,
    borderWidth: 4,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statusCore: { width: 44, height: 44, borderRadius: 22, opacity: 0.85 },
  statusText: { fontSize: font.title, fontWeight: '700', textAlign: 'center' },
  label: { color: colors.textMuted, fontSize: font.small },
  server: { color: colors.text, fontSize: font.title, fontWeight: '600' },
});

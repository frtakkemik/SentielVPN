import React, { useCallback, useEffect, useState } from 'react';
import { AppState, PermissionsAndroid, Platform, StyleSheet, Switch, Text, View } from 'react-native';
import { strings } from '../i18n';
import { Button, Card, Divider, ListRow, Notice, Screen, SectionTitle } from '../ui/components';
import { colors, font, spacing } from '../ui/theme';
import { toVpnError } from '../vpn/errors';
import type { WifiGuardState } from '../vpn/types';
import { useVpn } from '../vpn/VpnContext';
import { APP_VERSION } from '../version';

const t = strings.settings;
const w = strings.wifiGuard;

function WifiGuardCard() {
  const vpn = useVpn();
  const [state, setState] = useState<WifiGuardState | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => {
    vpn.getWifiGuard().then(setState, () => setState(null));
  }, [vpn]);

  useEffect(() => {
    load();
    // Notification permission may have been changed in system settings meanwhile.
    const sub = AppState.addEventListener('change', s => s === 'active' && load());
    return () => sub.remove();
  }, [load]);

  if (!state) {
    return null;
  }

  const toggle = async (enabled: boolean) => {
    setError(null);
    try {
      if (enabled && Platform.OS === 'android' && Number(Platform.Version) >= 33) {
        // Asked only now, when the user turns the alert on.
        await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS);
      }
      await vpn.setWifiGuard(enabled);
      load();
    } catch (e) {
      setError(strings.errors[toVpnError(e).code]);
    }
  };

  return (
    <Card>
      <View style={styles.toggleRow}>
        <View style={styles.toggleText}>
          <Text style={styles.title}>{w.title}</Text>
          <Text style={styles.body}>{w.body}</Text>
        </View>
        <Switch
          value={state.enabled}
          disabled={!state.supported}
          onValueChange={toggle}
          trackColor={{ true: colors.accentSoft, false: colors.surfaceRaised }}
          thumbColor={state.enabled ? colors.accent : colors.textSubtle}
          accessibilityLabel={w.title}
        />
      </View>
      {!state.supported ? <Notice tone="info" text={w.unsupported} /> : null}
      {state.enabled && !state.notificationsAllowed ? (
        <>
          <Notice tone="warning" text={w.notificationsOff} />
          <Button label={w.openNotificationSettings} kind="secondary" onPress={() => vpn.openSystemSettings('notifications')} />
        </>
      ) : null}
      {error ? <Notice tone="danger" text={error} /> : null}
    </Card>
  );
}

export function SettingsScreen({ onOpen }: {
  onOpen: (page: 'privacy' | 'licenses' | 'policy' | 'guide' | 'history' | 'audit') => void;
}) {
  return (
    <Screen title={t.title}>
      <Card>
        <ListRow icon="lock" title={strings.audit.entry} subtitle={strings.audit.subtitle} onPress={() => onOpen('audit')} />
        <Divider />
        <ListRow icon="clock" title={strings.history.entry} subtitle={strings.history.subtitle} onPress={() => onOpen('history')} />
      </Card>
      <WifiGuardCard />
      <Card>
        <ListRow icon="eyeOff" title={t.privacyReview} subtitle={t.privacy} onPress={() => onOpen('privacy')} />
        <Divider />
        <ListRow icon="shieldCheck" title={t.noTelemetryTitle} subtitle={t.noTelemetry} />
        <Divider />
        <ListRow icon="key" title={t.dataLocationTitle} subtitle={t.dataLocation} />
      </Card>
      <Card>
        <SectionTitle icon="info">{t.sectionAbout}</SectionTitle>
        <ListRow icon="server" title={t.serverGuide} onPress={() => onOpen('guide')} />
        <Divider />
        <ListRow icon="lock" title={t.privacyPolicy} onPress={() => onOpen('policy')} />
        <Divider />
        <ListRow icon="proof" title={t.licenses} onPress={() => onOpen('licenses')} />
        <Divider />
        <ListRow icon="info" title={t.version} subtitle={APP_VERSION} />
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  toggleRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  toggleText: { flex: 1, gap: spacing.xs },
  title: { color: colors.text, fontSize: font.body, fontWeight: '700' },
  body: { color: colors.textMuted, fontSize: font.small, lineHeight: 19 },
});

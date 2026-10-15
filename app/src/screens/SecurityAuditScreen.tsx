import React, { useCallback, useEffect, useState } from 'react';
import { AppState, StyleSheet, Text, View } from 'react-native';
import { strings } from '../i18n';
import { Body, Button, Card, CheckRow, CloseButton, Divider, Notice, Screen, type CheckStatus } from '../ui/components';
import { colors, font, spacing, toneColor, type Tone } from '../ui/theme';
import { auditScore, runAudit, type AuditFix, type AuditItem, type AuditStatus } from '../vpn/audit';
import { toVpnError } from '../vpn/errors';
import { isProbeValid } from '../vpn/stateMachine';
import { useVpn } from '../vpn/VpnContext';

const t = strings.audit;

const ROW_STATUS: Record<AuditStatus, CheckStatus> = {
  pass: 'pass',
  fail: 'fail',
  warn: 'unknown',
  unknown: 'info',
  manual: 'info',
};
const SUMMARY_TONE: Record<AuditStatus, Tone> = {
  pass: 'accent',
  fail: 'danger',
  warn: 'warning',
  manual: 'info',
  unknown: 'info',
};

export function SecurityAuditScreen({ onClose }: { onClose: () => void }) {
  const vpn = useVpn();
  const [items, setItems] = useState<AuditItem[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [running, setRunning] = useState(false);

  const tunnelUp = vpn.state.status?.tunnel === 'up';
  const activeId = vpn.state.status?.activeProfileId ?? null;
  const profile = vpn.profiles.find(p => p.id === activeId) ?? null;
  const probe = isProbeValid(vpn.state, vpn.nowMs) ? vpn.state.probe : null;

  const run = useCallback(async () => {
    setRunning(true);
    setError(null);
    try {
      const report = await vpn.getSecurityReport();
      setItems(runAudit({ report, diagnostics: vpn.diagnostics, profile, tunnelUp, probe }));
    } catch (e) {
      setError(strings.errors[toVpnError(e).code]);
    } finally {
      setRunning(false);
    }
  }, [vpn, profile, tunnelUp, probe]);

  useEffect(() => {
    run();
    // Re-check when the user comes back from a settings page we opened.
    const sub = AppState.addEventListener('change', s => s === 'active' && run());
    return () => sub.remove();
  }, [run]);

  const fix = (f: AuditFix) => {
    switch (f) {
      case 'connect':
        vpn.connect();
        return;
      case 'openVpnSettings':
        vpn.openSystemVpnSettings();
        return;
      case 'openBatterySettings':
        vpn.openSystemSettings('battery');
        return;
      case 'openPrivateDnsSettings':
        vpn.openSystemSettings('privateDns');
        return;
      case 'openAutostartSettings':
        vpn.openSystemSettings('autostart');
    }
  };

  const score = items ? auditScore(items) : null;
  return (
    <Screen title={t.title} subtitle={t.subtitle} right={<CloseButton onPress={onClose} label={strings.actions.close} />}>
      <Body muted>{t.intro}</Body>
      {error ? <Notice tone="danger" text={error} /> : null}
      {score ? (
        <Card>
          <View style={styles.summary}>
            <Text style={[styles.score, { color: toneColor(SUMMARY_TONE[score.worst]) }]}>
              {score.passed}/{score.total}
            </Text>
            <View style={styles.summaryText}>
              <Text style={styles.summaryTitle}>{t.verdict[score.worst]}</Text>
              <Text style={styles.summaryNote}>{t.scoreNote}</Text>
            </View>
          </View>
        </Card>
      ) : null}
      {items ? (
        <Card>
          {items.map((i, n) => (
            <View key={i.id} style={styles.item}>
              {n > 0 ? <Divider /> : null}
              <CheckRow
                label={t.checks[i.id]}
                value={t.status[i.status]}
                status={ROW_STATUS[i.status]}
                note={t.reasons[i.id]?.[i.reason]}
              />
              {i.fix && i.status !== 'pass' ? (
                <Button label={t.fixes[i.fix]} kind="secondary" onPress={() => fix(i.fix as AuditFix)} />
              ) : null}
            </View>
          ))}
        </Card>
      ) : null}
      <Button label={items ? t.rerun : t.run} icon="shieldCheck" onPress={run} busy={running} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  summary: { flexDirection: 'row', alignItems: 'center', gap: spacing.lg },
  score: { fontSize: font.display, fontWeight: '800' },
  summaryText: { flex: 1, gap: spacing.xxs },
  summaryTitle: { color: colors.text, fontSize: font.bodyLarge, fontWeight: '700' },
  summaryNote: { color: colors.textSubtle, fontSize: font.caption, lineHeight: 17 },
  item: { gap: spacing.sm },
});

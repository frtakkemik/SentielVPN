import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { strings } from '../i18n';
import { Body, Button, Card, CheckRow, Divider, Screen, SectionTitle, type CheckStatus } from '../ui/components';
import { Icon } from '../ui/icons';
import { colors, font, spacing, toneColor, toneSoft } from '../ui/theme';
import { diagnose, type DoctorCheck, type DoctorFix, type DoctorResult, type DoctorStatus } from '../vpn/doctor';
import type { NetworkReport } from '../vpn/types';
import { useVpn } from '../vpn/VpnContext';

const t = strings.doctor;

const statusMap: Record<DoctorStatus, CheckStatus> = {
  pass: 'pass',
  fail: 'fail',
  warn: 'unknown',
  skip: 'info',
};

function reasonText(c: DoctorCheck): string {
  return t.reasons[c.id]?.[c.reason] ?? t.notChecked;
}

export function DoctorScreen({ onClose, onOpenServers }: { onClose: () => void; onOpenServers: () => void }) {
  const vpn = useVpn();
  const [running, setRunning] = useState(false);
  const [result, setResult] = useState<DoctorResult | null>(null);

  const run = async () => {
    setRunning(true);
    try {
      let network: NetworkReport | null = null;
      try {
        network = await vpn.getNetworkReport();
      } catch {
        network = null; // reported as "could not read", never guessed
      }
      const status = vpn.state.status;
      const up = status?.tunnel === 'up';
      const profile = vpn.profiles.find(p => p.id === status?.activeProfileId) ?? vpn.selectedProfile;
      const probe = up && profile?.hasProbe ? await vpn.runProbe() : null;
      setResult(
        diagnose({
          hasProfile: vpn.profiles.some(p => p.complete),
          network,
          tunnel: status?.tunnel ?? 'down',
          upSinceMs: vpn.state.upSinceMs,
          lastHandshakeMs: vpn.state.lastHandshakeMs,
          probeOffered: profile?.hasProbe ?? false,
          probe,
          nowMs: Date.now(),
          stealthSuggestible: !!profile?.hasStealth && profile.transportMode !== 'stealth',
        }),
      );
    } finally {
      setRunning(false);
    }
  };

  const applyFix = async (fix: DoctorFix) => {
    switch (fix) {
      case 'addServer':
        onOpenServers();
        return;
      case 'openVpnSettings':
        vpn.openSystemVpnSettings();
        return;
      case 'connect':
        await vpn.connect();
        return;
      case 'reconnect':
        await vpn.reconnect();
        return;
      case 'loginToWifi':
        return; // instruction only: the OS shows its own sign-in notification
      case 'enableStealth': {
        const target = vpn.profiles.find(p => p.id === vpn.state.status?.activeProfileId) ?? vpn.selectedProfile;
        if (target) {
          await vpn.setTransportMode(target.id, 'stealth');
          await vpn.reconnect();
        }
        return;
      }
    }
  };

  const culprit = result?.culprit ?? null;
  const tone = culprit === null ? 'accent' : culprit.status === 'fail' ? 'danger' : 'warning';

  return (
    <Screen title={t.title} subtitle={t.subtitle}>
      <Body muted>{t.intro}</Body>

      {result ? (
        <Card style={[styles.verdict, { borderColor: toneColor(tone), backgroundColor: toneSoft(tone) }]}>
          <View style={styles.verdictHead}>
            <Icon name={culprit ? 'alert' : 'shieldCheck'} size={24} color={toneColor(tone)} />
            <Text style={[styles.verdictTitle, { color: toneColor(tone) }]}>
              {culprit ? `${t.problemTitle}: ${t.checkTitles[culprit.id]}` : t.allGoodTitle}
            </Text>
          </View>
          <Text style={styles.verdictBody}>{culprit ? reasonText(culprit) : t.allGoodBody}</Text>
          {culprit?.fix && t.fixes[culprit.fix] ? (
            <Button label={t.fixes[culprit.fix]} onPress={() => applyFix(culprit.fix!)} />
          ) : null}
        </Card>
      ) : null}

      <Button label={result ? t.rerun : t.run} icon="shieldCheck" kind={result ? 'secondary' : 'primary'} onPress={run} busy={running} />

      {result ? (
        <Card>
          <SectionTitle icon="proof">{t.checksTitle}</SectionTitle>
          {result.checks.map((c, i) => (
            <View key={c.id} style={styles.checkWrap}>
              {i > 0 ? <Divider /> : null}
              <CheckRow
                label={t.checkTitles[c.id]}
                value={c.status === 'skip' ? t.notChecked : reasonText(c)}
                status={statusMap[c.status]}
              />
            </View>
          ))}
        </Card>
      ) : null}

      <Button label={strings.actions.close} kind="ghost" onPress={onClose} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  verdict: { borderWidth: 1 },
  verdictHead: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  verdictTitle: { flex: 1, fontSize: font.bodyLarge, fontWeight: '800' },
  verdictBody: { color: colors.text, fontSize: font.body, lineHeight: 22 },
  checkWrap: { gap: spacing.sm },
});

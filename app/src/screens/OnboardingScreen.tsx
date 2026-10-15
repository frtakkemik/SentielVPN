import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { strings } from '../i18n';
import { Button, Card, Screen } from '../ui/components';
import { Icon, type IconName } from '../ui/icons';
import { colors, font, radius, spacing } from '../ui/theme';

const t = strings.onboarding;
// One icon per point, in the order of strings.onboarding.points.
const POINT_ICONS: IconName[] = ['lock', 'server', 'eyeOff', 'alert', 'power'];

/** Privacy summary shown before the first connection (and on demand from Settings). */
export function OnboardingScreen({ onAccept }: { onAccept: () => void }) {
  return (
    <Screen title={t.title} subtitle={t.subtitle}>
      <View style={styles.hero}>
        <View style={styles.heroIcon}>
          <Icon name="shieldCheck" size={44} color={colors.accent} strokeWidth={1.6} />
        </View>
        <Text style={styles.heroText}>{t.lead}</Text>
      </View>
      {t.points.map((point, i) => (
        <Card key={point.title} style={styles.point}>
          <View style={styles.pointIcon}>
            <Icon name={POINT_ICONS[i] ?? 'info'} size={20} color={colors.text} />
          </View>
          <View style={styles.pointText}>
            <Text style={styles.pointTitle}>{point.title}</Text>
            <Text style={styles.pointBody}>{point.body}</Text>
          </View>
        </Card>
      ))}
      <Button label={strings.actions.accept} onPress={onAccept} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  hero: { alignItems: 'center', gap: spacing.md, paddingVertical: spacing.md },
  heroIcon: {
    width: 88,
    height: 88,
    borderRadius: 44,
    backgroundColor: colors.accentSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroText: { color: colors.textMuted, fontSize: font.body, lineHeight: 22, textAlign: 'center' },
  point: { flexDirection: 'row', alignItems: 'flex-start' },
  pointIcon: {
    width: 40,
    height: 40,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceRaised,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pointText: { flex: 1, gap: spacing.xs },
  pointTitle: { color: colors.text, fontSize: font.body, fontWeight: '700' },
  pointBody: { color: colors.textMuted, fontSize: font.small, lineHeight: 20 },
});

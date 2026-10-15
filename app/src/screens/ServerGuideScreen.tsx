import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { releaseConfig, SERVER_BUNDLE_VERSION } from '../config/release';
import { strings } from '../i18n';
import { Body, Card, CloseButton, Notice, Screen, SectionTitle } from '../ui/components';
import { colors, font, radius, spacing } from '../ui/theme';

const t = strings.guide;

/** Shell commands for the published, checksummed server bundle (scripts/package-server.sh). */
export function serverCommands(baseUrl: string | null, version = SERVER_BUNDLE_VERSION): string {
  const base = (baseUrl ?? 'https://<download-url>').replace(/\/+$/, '');
  const name = `sentinel-server-${version}`;
  return [
    `curl -fsSLO ${base}/${name}.tar.gz`,
    `curl -fsSLO ${base}/${name}.SHA256SUMS`,
    `sha256sum -c ${name}.SHA256SUMS`,
    `tar xzf ${name}.tar.gz && cd ${name}`,
    'sudo PUBLIC_ENDPOINT=vpn.example.com ./setup-server.sh',
  ].join('\n');
}

export function ServerGuideScreen({ onClose }: { onClose: () => void }) {
  return (
    <Screen
      title={t.title}
      subtitle={t.subtitle}
      right={<CloseButton onPress={onClose} label={strings.actions.close} />}>
      <Body muted>{t.intro}</Body>
      <Notice tone="info" text={`${t.safetyTitle}: ${t.safety}`} />
      {t.steps.map((step, i) => (
        <Card key={step.title}>
          <View style={styles.stepHead}>
            <View style={styles.num}>
              <Text style={styles.numText}>{i + 1}</Text>
            </View>
            <Text style={styles.stepTitle}>{step.title}</Text>
          </View>
          <Body>{step.body}</Body>
          {i === 1 ? (
            <>
              <SectionTitle>{t.commandsTitle}</SectionTitle>
              <Text style={styles.mono} selectable>
                {serverCommands(releaseConfig.serverBundleBaseUrl)}
              </Text>
              <Text style={styles.note}>{t.commandsNote}</Text>
            </>
          ) : null}
        </Card>
      ))}
    </Screen>
  );
}

const styles = StyleSheet.create({
  stepHead: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  num: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: colors.accentSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  numText: { color: colors.accent, fontWeight: '700', fontSize: font.small },
  stepTitle: { color: colors.text, fontSize: font.bodyLarge, fontWeight: '700', flex: 1 },
  mono: {
    color: colors.text,
    fontFamily: 'monospace',
    fontSize: font.caption,
    lineHeight: 18,
    backgroundColor: colors.bg,
    padding: spacing.md,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.border,
  },
  note: { color: colors.textSubtle, fontSize: font.caption, lineHeight: 17 },
});

import React, { useMemo, useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { locale, strings } from '../i18n';
import { licenseData } from '../legal/licenses.generated';
import { Body, Card, CloseButton, Screen } from '../ui/components';
import { Icon } from '../ui/icons';
import { colors, font, radius, spacing } from '../ui/theme';

const t = strings.licenses;

export function LicensesScreen({ onClose }: { onClose: () => void }) {
  const [open, setOpen] = useState<string | null>(null);
  const platform = Platform.OS === 'ios' ? 'ios' : 'android';
  const components = useMemo(
    () => licenseData.components.filter(c => c.platforms.includes(platform)),
    [platform],
  );

  return (
    <Screen
      title={t.title}
      subtitle={t.subtitle}
      right={<CloseButton onPress={onClose} label={strings.actions.close} />}>
      <Body muted>{t.intro}</Body>
      {components.map(c => {
        const expanded = open === c.name;
        return (
          <Card key={c.name}>
            <Pressable
              onPress={() => setOpen(expanded ? null : c.name)}
              accessibilityRole="button"
              accessibilityState={{ expanded }}
              style={styles.head}>
              <View style={styles.headText}>
                <Text style={styles.name}>{c.name}</Text>
                <Text style={styles.meta}>
                  {c.version} · {c.license}
                </Text>
                <Text style={styles.meta}>
                  {t.usedFor}: {c.use[locale]}
                </Text>
              </View>
              <Icon name="chevronRight" size={18} color={colors.textSubtle} />
            </Pressable>
            {expanded ? (
              <View style={styles.textBox}>
                <Text style={styles.url} selectable>
                  {c.url}
                </Text>
                {c.copyright ? (
                  <Text style={styles.licenseText} selectable>
                    {c.copyright}
                  </Text>
                ) : null}
                <Text style={styles.licenseText} selectable>
                  {licenseData.texts[c.text]}
                </Text>
              </View>
            ) : null}
          </Card>
        );
      })}
    </Screen>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  headText: { flex: 1, gap: 2 },
  name: { color: colors.text, fontSize: font.body, fontWeight: '700' },
  meta: { color: colors.textMuted, fontSize: font.small },
  textBox: { gap: spacing.sm, backgroundColor: colors.bg, borderRadius: radius.sm, padding: spacing.md },
  url: { color: colors.info, fontSize: font.small },
  licenseText: { color: colors.textMuted, fontSize: font.caption, fontFamily: 'monospace', lineHeight: 17 },
});

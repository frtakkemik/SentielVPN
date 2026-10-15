import React from 'react';
import { StyleSheet, Text } from 'react-native';
import { releaseConfig } from '../config/release';
import { locale, strings } from '../i18n';
import { PRIVACY_POLICY_DATE, privacyPolicy } from '../legal/privacyPolicy';
import { Body, Card, CloseButton, Screen, SectionTitle } from '../ui/components';
import { colors, font } from '../ui/theme';

const t = strings.privacyPolicy;

export function PrivacyPolicyScreen({ onClose }: { onClose: () => void }) {
  const { publisherName, contactEmail, privacyPolicyUrl } = releaseConfig;
  return (
    <Screen
      title={t.title}
      subtitle={`${t.subtitle} · ${PRIVACY_POLICY_DATE}`}
      right={<CloseButton onPress={onClose} label={strings.actions.close} />}>
      {privacyPolicy[locale].map(section => (
        <Card key={section.title}>
          <SectionTitle>{section.title}</SectionTitle>
          {section.body.map(p => (
            <Body key={p}>{p}</Body>
          ))}
        </Card>
      ))}
      {publisherName || contactEmail || privacyPolicyUrl ? (
        <Card>
          {publisherName ? <Text style={styles.contact}>{publisherName}</Text> : null}
          {contactEmail ? (
            <Text style={styles.contact} selectable>
              {contactEmail}
            </Text>
          ) : null}
          {privacyPolicyUrl ? (
            <Text style={styles.link} selectable>
              {privacyPolicyUrl}
            </Text>
          ) : null}
        </Card>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  contact: { color: colors.text, fontSize: font.body },
  link: { color: colors.info, fontSize: font.small },
});

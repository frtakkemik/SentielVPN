import React from 'react';
import { strings } from '../i18n';
import { Body, Button, Card, CheckRow, Screen, SectionTitle } from '../ui/components';
import { APP_VERSION } from '../version';

export function SettingsScreen({ onShowPrivacy }: { onShowPrivacy: () => void }) {
  return (
    <Screen title={strings.settings.title}>
      <Card>
        <SectionTitle>{strings.settings.privacy}</SectionTitle>
        <Body muted>{strings.settings.noTelemetry}</Body>
        <Body muted>{strings.settings.dataLocation}</Body>
        <Button label={strings.settings.privacyReview} kind="secondary" onPress={onShowPrivacy} />
      </Card>
      <Card>
        <CheckRow label={strings.settings.version} value={APP_VERSION} status="info" />
      </Card>
    </Screen>
  );
}

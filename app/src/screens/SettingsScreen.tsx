import React from 'react';
import { strings } from '../i18n';
import { Card, Divider, ListRow, Screen } from '../ui/components';
import { APP_VERSION } from '../version';

const t = strings.settings;

export function SettingsScreen({ onShowPrivacy }: { onShowPrivacy: () => void }) {
  return (
    <Screen title={t.title}>
      <Card>
        <ListRow icon="eyeOff" title={t.privacyReview} subtitle={t.privacy} onPress={onShowPrivacy} />
        <Divider />
        <ListRow icon="shieldCheck" title={t.noTelemetryTitle} subtitle={t.noTelemetry} />
        <Divider />
        <ListRow icon="key" title={t.dataLocationTitle} subtitle={t.dataLocation} />
      </Card>
      <Card>
        <ListRow icon="info" title={t.version} subtitle={APP_VERSION} />
      </Card>
    </Screen>
  );
}

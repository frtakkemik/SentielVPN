import React from 'react';
import { strings } from '../i18n';
import { Card, Divider, ListRow, Screen, SectionTitle } from '../ui/components';
import { APP_VERSION } from '../version';

const t = strings.settings;

export function SettingsScreen({ onOpen }: { onOpen: (page: 'privacy' | 'licenses' | 'policy' | 'guide') => void }) {
  return (
    <Screen title={t.title}>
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

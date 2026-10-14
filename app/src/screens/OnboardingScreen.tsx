import React from 'react';
import { strings } from '../i18n';
import { Body, Button, Card, Screen, SectionTitle } from '../ui/components';

/** Privacy summary shown before the first connection (and on demand from Settings). */
export function OnboardingScreen({ onAccept }: { onAccept: () => void }) {
  return (
    <Screen title={strings.onboarding.title}>
      {strings.onboarding.points.map(point => (
        <Card key={point.title}>
          <SectionTitle>{point.title}</SectionTitle>
          <Body muted>{point.body}</Body>
        </Card>
      ))}
      <Button label={strings.actions.accept} onPress={onAccept} />
    </Screen>
  );
}

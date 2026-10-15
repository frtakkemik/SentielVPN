import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import { AppRoot } from '../src/AppRoot';
import { strings } from '../src/i18n';
import { peerLabel } from '../src/screens/ServersScreen';
import { UnavailableVpnProvider } from '../src/vpn/VpnProvider';

class AcceptedUnavailableProvider extends UnavailableVpnProvider {
  getPrivacyAccepted() {
    return Promise.resolve(true);
  }
}

function allText(tree: ReactTestRenderer.ReactTestRenderer): string {
  return JSON.stringify(tree.toJSON());
}

test('shows the privacy summary before first use', async () => {
  let tree!: ReactTestRenderer.ReactTestRenderer;
  await ReactTestRenderer.act(async () => {
    tree = ReactTestRenderer.create(<AppRoot provider={new UnavailableVpnProvider()} />);
  });
  expect(allText(tree)).toContain(strings.onboarding.title);
});

test('without a native VPN layer it shows an explicit unavailable state, never a fake server', async () => {
  let tree!: ReactTestRenderer.ReactTestRenderer;
  await ReactTestRenderer.act(async () => {
    tree = ReactTestRenderer.create(<AppRoot provider={new AcceptedUnavailableProvider()} />);
  });
  const text = allText(tree);
  expect(text).toContain(strings.home.unavailable);
  expect(text).toContain(strings.phase.notConfigured);
  expect(text).toContain(strings.home.addServerHint);
  expect(text).not.toContain(strings.phase.connected);
  expect(text).not.toContain(strings.phase.verified);
});

test('peer labels are shell-safe', () => {
  expect(peerLabel('Frankfurt Test #1; rm -rf /')).toBe('frankfurt-test-1-rm-rf');
  expect(peerLabel('***')).toBe('device');
});

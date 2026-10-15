import React, { useEffect, useMemo, useState } from 'react';
import { BackHandler, Pressable, StatusBar, StyleSheet, Text, View } from 'react-native';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { strings } from './i18n';
import { DoctorScreen } from './screens/DoctorScreen';
import { HistoryScreen } from './screens/HistoryScreen';
import { HomeScreen } from './screens/HomeScreen';
import { LicensesScreen } from './screens/LicensesScreen';
import { OnboardingScreen } from './screens/OnboardingScreen';
import { PrivacyPolicyScreen } from './screens/PrivacyPolicyScreen';
import { ProtectionScreen } from './screens/ProtectionScreen';
import { SecurityAuditScreen } from './screens/SecurityAuditScreen';
import { ServerGuideScreen } from './screens/ServerGuideScreen';
import { ServersScreen } from './screens/ServersScreen';
import { SettingsScreen } from './screens/SettingsScreen';
import { Icon, type IconName } from './ui/icons';
import { colors, font, minTouch, spacing } from './ui/theme';
import { createVpnProvider, type VpnProvider } from './vpn/VpnProvider';
import { VpnProviderRoot } from './vpn/VpnContext';

type Tab = 'home' | 'servers' | 'protection' | 'settings';
/** Full-screen pages shown above the tabs; Back closes them. */
type Overlay = 'privacy' | 'doctor' | 'licenses' | 'policy' | 'guide' | 'audit' | 'history';
const TABS: Tab[] = ['home', 'servers', 'protection', 'settings'];
const TAB_ICONS: Record<Tab, IconName> = {
  home: 'home',
  servers: 'server',
  protection: 'proof',
  settings: 'settings',
};

// Navigation is a 4-tab state switch; a navigation library would add native
// dependencies (supply-chain surface) without adding value at this size.
function TabBar({ current, onChange }: { current: Tab; onChange: (t: Tab) => void }) {
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.tabBar, { paddingBottom: Math.max(insets.bottom, spacing.sm) }]} accessibilityRole="tablist">
      {TABS.map(tab => {
        const selected = tab === current;
        return (
          <Pressable
            key={tab}
            onPress={() => onChange(tab)}
            accessibilityRole="tab"
            accessibilityState={{ selected }}
            style={styles.tab}>
            <Icon name={TAB_ICONS[tab]} size={22} color={selected ? colors.accent : colors.textSubtle} />
            <Text style={[styles.tabLabel, selected && styles.tabLabelSelected]}>
              {strings.tabs[tab]}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

function Shell({ provider }: { provider: VpnProvider }) {
  const [tab, setTab] = useState<Tab>('home');
  const [privacyAccepted, setPrivacyAccepted] = useState<boolean | null>(null);
  const [overlay, setOverlay] = useState<Overlay | null>(null);
  const close = () => setOverlay(null);

  useEffect(() => {
    let alive = true;
    provider
      .getPrivacyAccepted()
      .then(v => alive && setPrivacyAccepted(v))
      .catch(() => alive && setPrivacyAccepted(false));
    return () => {
      alive = false;
    };
  }, [provider]);

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (overlay) {
        setOverlay(null);
        return true;
      }
      if (tab !== 'home') {
        setTab('home');
        return true;
      }
      return false;
    });
    return () => sub.remove();
  }, [tab, overlay]);

  if (privacyAccepted === null) {
    return <View style={styles.fill} />;
  }

  if (!privacyAccepted || overlay === 'privacy') {
    return (
      <OnboardingScreen
        onAccept={() => {
          setOverlay(null);
          setPrivacyAccepted(true);
          // Persisting may fail on an unavailable native layer; the summary then simply shows again.
          provider.setPrivacyAccepted(true).catch(() => {});
        }}
      />
    );
  }

  if (overlay === 'doctor') {
    return (
      <DoctorScreen
        onClose={close}
        onOpenServers={() => {
          setOverlay(null);
          setTab('servers');
        }}
      />
    );
  }
  if (overlay === 'licenses') {
    return <LicensesScreen onClose={close} />;
  }
  if (overlay === 'policy') {
    return <PrivacyPolicyScreen onClose={close} />;
  }
  if (overlay === 'guide') {
    return <ServerGuideScreen onClose={close} />;
  }
  if (overlay === 'audit') {
    return <SecurityAuditScreen onClose={close} />;
  }
  if (overlay === 'history') {
    return <HistoryScreen onClose={close} />;
  }

  return (
    <View style={styles.fill}>
      <View style={styles.fill}>
        {tab === 'home' ? (
          <HomeScreen
            onOpenProtection={() => setTab('protection')}
            onOpenServers={() => setTab('servers')}
            onOpenDoctor={() => setOverlay('doctor')}
            onOpenAudit={() => setOverlay('audit')}
          />
        ) : null}
        {tab === 'servers' ? <ServersScreen onOpenGuide={() => setOverlay('guide')} /> : null}
        {tab === 'protection' ? <ProtectionScreen
            onOpenDoctor={() => setOverlay('doctor')}
            onOpenAudit={() => setOverlay('audit')}
            onOpenHistory={() => setOverlay('history')}
          /> : null}
        {tab === 'settings' ? <SettingsScreen onOpen={setOverlay} /> : null}
      </View>
      <TabBar current={tab} onChange={setTab} />
    </View>
  );
}

export function AppRoot({ provider: injected }: { provider?: VpnProvider }) {
  const provider = useMemo(() => injected ?? createVpnProvider(), [injected]);
  return (
    <SafeAreaProvider>
      <StatusBar barStyle="light-content" />
      <VpnProviderRoot provider={provider}>
        <View style={styles.root}>
          <Shell provider={provider} />
        </View>
      </VpnProviderRoot>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  fill: { flex: 1, backgroundColor: colors.bg },
  tabBar: {
    flexDirection: 'row',
    backgroundColor: colors.bgElevated,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingTop: spacing.sm,
  },
  tab: { flex: 1, minHeight: minTouch, alignItems: 'center', justifyContent: 'center', gap: 3 },
  tabLabel: { color: colors.textSubtle, fontSize: font.caption, fontWeight: '600' },
  tabLabelSelected: { color: colors.accent, fontWeight: '700' },
});

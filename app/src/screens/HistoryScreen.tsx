import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Alert, StyleSheet, Switch, Text, View } from 'react-native';
import { locale, strings } from '../i18n';
import { formatDuration } from '../ui/format';
import { Body, Button, Card, CloseButton, Divider, Notice, Screen, SectionTitle } from '../ui/components';
import { Icon, type IconName } from '../ui/icons';
import { colors, font, radius, spacing, toneColor, type Tone } from '../ui/theme';
import { toVpnError } from '../vpn/errors';
import { summarizeHistory, type HistoryEvent, type HistoryEventType } from '../vpn/history';
import type { HistoryData } from '../vpn/types';
import { useVpn } from '../vpn/VpnContext';

const t = strings.history;
const DAY_MS = 24 * 60 * 60 * 1000;

const LOOK: Record<HistoryEventType, { icon: IconName; tone: Tone }> = {
  up: { icon: 'lock', tone: 'info' },
  verified: { icon: 'shieldCheck', tone: 'accent' },
  unverified: { icon: 'shieldAlert', tone: 'warning' },
  down_user: { icon: 'power', tone: 'neutral' },
  down_external: { icon: 'alert', tone: 'danger' },
  connect_failed: { icon: 'x', tone: 'danger' },
  app_start: { icon: 'info', tone: 'neutral' },
  always_on: { icon: 'shield', tone: 'info' },
};

function timeOf(ms: number) {
  try {
    return new Date(ms).toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' });
  } catch {
    return new Date(ms).toISOString().slice(11, 16);
  }
}

function dayOf(ms: number) {
  try {
    return new Date(ms).toLocaleDateString(locale, { weekday: 'long', day: 'numeric', month: 'long' });
  } catch {
    return new Date(ms).toISOString().slice(0, 10);
  }
}

export function HistoryScreen({ onClose }: { onClose: () => void }) {
  const vpn = useVpn();
  const [data, setData] = useState<HistoryData | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setData(await vpn.getHistory());
      setError(null);
    } catch (e) {
      setError(strings.errors[toVpnError(e).code]);
    }
  }, [vpn]);

  useEffect(() => {
    load();
  }, [load]);

  const tunnelUp = vpn.state.status?.tunnel === 'up';
  const summary = useMemo(
    () => (data ? summarizeHistory(data.events, Date.now(), DAY_MS, tunnelUp) : null),
    [data, tunnelUp],
  );
  const groups = useMemo(() => {
    const out: { day: string; events: HistoryEvent[] }[] = [];
    for (const e of [...(data?.events ?? [])].sort((a, b) => b.t - a.t)) {
      const d = dayOf(e.t);
      const last = out[out.length - 1];
      if (last && last.day === d) {
        last.events.push(e);
      } else {
        out.push({ day: d, events: [e] });
      }
    }
    return out;
  }, [data]);

  const profileName = (id: string) => vpn.profiles.find(p => p.id === id)?.name ?? (id ? t.deletedProfile : '');
  const detailOf = (e: HistoryEvent) => {
    if (e.type === 'connect_failed') {
      return strings.errors[e.detail as keyof typeof strings.errors] ?? e.detail;
    }
    return [profileName(e.profileId), e.detail].filter(Boolean).join(' · ');
  };

  const setEnabled = async (enabled: boolean) => {
    try {
      await vpn.setHistoryEnabled(enabled);
      await load();
    } catch (e) {
      setError(strings.errors[toVpnError(e).code]);
    }
  };

  const confirmClear = () =>
    Alert.alert(t.clearTitle, t.clearBody, [
      { text: strings.actions.cancel, style: 'cancel' },
      {
        text: strings.actions.delete,
        style: 'destructive',
        onPress: () => {
          vpn.clearHistory().then(load, e => setError(strings.errors[toVpnError(e).code]));
        },
      },
    ]);

  return (
    <Screen title={t.title} subtitle={t.subtitle} right={<CloseButton onPress={onClose} label={strings.actions.close} />}>
      <Body muted>{t.intro}</Body>
      {error ? <Notice tone="danger" text={error} /> : null}
      {data && !data.supported ? <Notice tone="info" text={t.unsupported} /> : null}

      {summary && data?.enabled ? (
        <Card>
          <SectionTitle icon="clock">{t.last24h}</SectionTitle>
          <View style={styles.stats}>
            <Stat label={t.protectedTime} value={formatDuration(summary.protectedMs)} tone="accent" />
            <Stat label={t.drops} value={String(summary.externalDrops)} tone={summary.externalDrops ? 'danger' : 'neutral'} />
            <Stat
              label={t.verificationLosses}
              value={String(summary.verificationLosses)}
              tone={summary.verificationLosses ? 'warning' : 'neutral'}
            />
          </View>
          {summary.transports.length ? (
            <Text style={styles.note}>
              {t.transportsUsed}: {summary.transports.join(', ')}
            </Text>
          ) : null}
          {summary.unknownGaps ? <Text style={styles.note}>{t.gaps(summary.unknownGaps)}</Text> : null}
        </Card>
      ) : null}

      {data?.enabled && groups.length === 0 ? <Body muted>{t.empty}</Body> : null}
      {groups.map(g => (
        <Card key={g.day}>
          <SectionTitle>{g.day}</SectionTitle>
          {g.events.map((e, i) => (
            <View key={`${e.t}-${i}`}>
              {i > 0 ? <Divider /> : null}
              <View style={styles.row}>
                <View style={[styles.dot, { borderColor: toneColor(LOOK[e.type].tone) }]}>
                  <Icon name={LOOK[e.type].icon} size={14} color={toneColor(LOOK[e.type].tone)} strokeWidth={2.2} />
                </View>
                <View style={styles.rowText}>
                  <Text style={styles.rowTitle}>{t.events[e.type]}</Text>
                  {detailOf(e) ? <Text style={styles.rowDetail}>{detailOf(e)}</Text> : null}
                </View>
                <Text style={styles.time}>{timeOf(e.t)}</Text>
              </View>
            </View>
          ))}
        </Card>
      ))}

      {data?.supported ? (
        <Card>
          <View style={styles.toggle}>
            <View style={styles.rowText}>
              <Text style={styles.rowTitle}>{t.record}</Text>
              <Text style={styles.rowDetail}>{t.recordNote}</Text>
            </View>
            <Switch
              value={data.enabled}
              onValueChange={setEnabled}
              trackColor={{ true: colors.accentSoft, false: colors.surfaceRaised }}
              thumbColor={data.enabled ? colors.accent : colors.textSubtle}
              accessibilityLabel={t.record}
            />
          </View>
          {data.enabled && data.events.length ? (
            <Button label={t.clear} icon="trash" kind="ghost" onPress={confirmClear} />
          ) : null}
        </Card>
      ) : null}
    </Screen>
  );
}

function Stat({ label, value, tone }: { label: string; value: string; tone: Tone }) {
  return (
    <View style={styles.stat}>
      <Text style={[styles.statValue, { color: toneColor(tone) }]}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  stats: { flexDirection: 'row', gap: spacing.sm },
  stat: { flex: 1, backgroundColor: colors.bgElevated, borderRadius: radius.md, padding: spacing.md, gap: spacing.xxs },
  statValue: { fontSize: font.bodyLarge, fontWeight: '800' },
  statLabel: { color: colors.textMuted, fontSize: font.caption },
  note: { color: colors.textSubtle, fontSize: font.caption, lineHeight: 17 },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: spacing.xs },
  dot: { width: 28, height: 28, borderRadius: 14, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  rowText: { flex: 1, gap: 2 },
  rowTitle: { color: colors.text, fontSize: font.body, fontWeight: '600' },
  rowDetail: { color: colors.textMuted, fontSize: font.small },
  time: { color: colors.textSubtle, fontSize: font.small, fontVariant: ['tabular-nums'] },
  toggle: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
});

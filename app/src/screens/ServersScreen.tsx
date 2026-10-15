import React, { useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { strings } from '../i18n';
import { Button, Card, Divider, Notice, Screen, SectionTitle, StatusPill } from '../ui/components';
import { Icon } from '../ui/icons';
import { colors, font, minTouch, radius, spacing } from '../ui/theme';
import { toVpnError } from '../vpn/errors';
import { looksLikeInvite, parseInvite } from '../vpn/invite';
import { validateProvisioning } from '../vpn/provisioning';
import type { Profile } from '../vpn/types';
import { useVpn } from '../vpn/VpnContext';

const t = strings.servers;

/** Label passed to the server script; restricted so it is safe to paste into a shell. */
export function peerLabel(name: string): string {
  const slug = name
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 24);
  return slug || 'device';
}

export function serverCommand(profile: Profile): string {
  return `sudo sentinel-peer add ${profile.publicKey} ${peerLabel(profile.name)}`;
}

function ProfileCard({ profile, active, selected, onPress, onDelete, onUpdate }: {
  profile: Profile;
  active: boolean;
  selected: boolean;
  onPress: () => void;
  onDelete: () => void;
  onUpdate: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      accessibilityLabel={profile.name}
      style={({ pressed }) => [styles.profile, selected && styles.profileSelected, pressed && styles.pressed]}>
      <View style={styles.profileTop}>
        <View style={[styles.profileIcon, selected && styles.profileIconSelected]}>
          <Icon name="server" size={22} color={selected ? colors.accent : colors.text} />
        </View>
        <View style={styles.profileText}>
          <Text style={styles.profileName}>{profile.name}</Text>
          <Text style={styles.profileSub}>{profile.endpoint ?? t.draft}</Text>
        </View>
        <StatusPill
          label={active ? t.active : profile.complete ? t.ready : t.draft}
          tone={active ? 'accent' : profile.complete ? 'info' : 'warning'}
        />
      </View>
      {profile.complete ? (
        <View style={styles.metaRow}>
          <Icon name="globe" size={16} color={colors.textSubtle} />
          <Text style={styles.meta}>{profile.ipv6Egress ? t.ipv6Yes : t.ipv6No}</Text>
        </View>
      ) : null}
      {profile.complete && profile.hasStealth ? (
        <StealthToggle profile={profile} />
      ) : null}
      <View style={styles.profileActions}>
        {profile.complete ? (
          <Pressable
            onPress={onUpdate}
            accessibilityRole="button"
            accessibilityLabel={`${t.update}: ${profile.name}`}
            hitSlop={8}
            style={styles.deleteBtn}>
            <Icon name="qr" size={16} color={colors.textMuted} />
            <Text style={styles.updateText}>{t.update}</Text>
          </Pressable>
        ) : null}
        <Pressable
          onPress={onDelete}
          accessibilityRole="button"
          accessibilityLabel={`${strings.actions.delete}: ${profile.name}`}
          hitSlop={8}
          style={styles.deleteBtn}>
          <Icon name="trash" size={16} color={colors.danger} />
          <Text style={styles.deleteText}>{strings.actions.delete}</Text>
        </Pressable>
      </View>
    </Pressable>
  );
}

function StealthToggle({ profile }: { profile: Profile }) {
  const vpn = useVpn();
  const options: { mode: Profile['transportMode']; label: string }[] = [
    { mode: 'auto', label: t.stealthAuto },
    { mode: 'stealth', label: t.stealthAlways },
  ];
  return (
    <View style={styles.stealth}>
      <View style={styles.metaRow}>
        <Icon name="eyeOff" size={16} color={colors.textMuted} />
        <Text style={styles.stealthTitle}>{t.stealthTitle}</Text>
      </View>
      <Text style={styles.meta}>{t.stealthBody}</Text>
      <View style={styles.segment} accessibilityRole="radiogroup">
        {options.map(o => {
          const selected = profile.transportMode === o.mode;
          return (
            <Pressable
              key={o.mode}
              accessibilityRole="radio"
              accessibilityState={{ selected }}
              onPress={() => vpn.setTransportMode(profile.id, o.mode).catch(() => {})}
              style={[styles.segmentItem, selected && styles.segmentItemOn]}>
              <Text style={[styles.segmentText, selected && styles.segmentTextOn]}>{o.label}</Text>
            </Pressable>
          );
        })}
      </View>
      <Text style={styles.caption}>{profile.transportMode === 'stealth' ? t.stealthAlwaysHint : t.stealthAutoHint}</Text>
    </View>
  );
}

function Step({ n, title, done, children }: { n: number; title: string; done?: boolean; children: React.ReactNode }) {
  return (
    <View style={styles.step}>
      <View style={styles.stepRail}>
        <View style={[styles.stepDot, done && styles.stepDotDone]}>
          {done ? <Icon name="check" size={14} color={colors.accentText} strokeWidth={2.6} /> : <Text style={styles.stepNum}>{n}</Text>}
        </View>
      </View>
      <View style={styles.stepBody}>
        <Text style={styles.stepTitle}>{title}</Text>
        {children}
      </View>
    </View>
  );
}

function SetupFlow({ draft, onDone }: { draft: Profile; onDone: () => void }) {
  const vpn = useVpn();
  const [text, setText] = useState('');
  const [issue, setIssue] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    try {
      await vpn.copyPublicKey(draft.id);
      setCopied(true);
    } catch (e) {
      setIssue(strings.errors[toVpnError(e).code]);
    }
  };

  const save = async (input: string = text) => {
    const doc = input.trim();
    const check = validateProvisioning(doc, draft.publicKey);
    if (!check.ok) {
      setIssue(strings.provisioningIssues[check.issue]);
      return;
    }
    setSaving(true);
    setIssue(null);
    try {
      await vpn.completeProfile(draft.id, doc);
      onDone();
    } catch (e) {
      setIssue(strings.errors[toVpnError(e).code]);
    } finally {
      setSaving(false);
    }
  };

  const scan = async () => {
    setIssue(null);
    try {
      const scanned = await vpn.scanQrCode();
      setText(scanned);
      await save(scanned);
    } catch (e) {
      const code = toVpnError(e).code;
      if (code !== 'SCAN_CANCELLED') {
        setIssue(strings.errors[code]);
      }
    }
  };

  return (
    <Card>
      <SectionTitle icon="key">{draft.name}</SectionTitle>
      {draft.complete ? <Notice tone="info" text={t.updateHint} /> : null}
      <Step n={1} title={t.step1Title} done>
        <Text style={styles.stepText}>{t.step1Body}</Text>
        <Text style={styles.mono} selectable>
          {draft.publicKey}
        </Text>
        <Button
          label={copied ? strings.actions.copied : strings.actions.copy}
          icon={copied ? 'check' : 'copy'}
          kind="secondary"
          onPress={copy}
        />
      </Step>
      <Step n={2} title={t.step2Title}>
        <Text style={styles.mono} selectable>
          {serverCommand(draft)}
        </Text>
      </Step>
      <Step n={3} title={t.step3Title}>
        <Text style={styles.stepText}>{t.step3Body}</Text>
        <Button label={strings.actions.scanQr} icon="qr" onPress={scan} busy={saving} />
        <Text style={styles.orPaste}>{t.orPaste}</Text>
        <TextInput
          style={styles.input}
          multiline
          value={text}
          onChangeText={setText}
          placeholder={t.pastePlaceholder}
          placeholderTextColor={colors.textSubtle}
          autoCapitalize="none"
          autoCorrect={false}
          // Keeps provisioning text out of keyboard learning/suggestion stores.
          importantForAutofill="no"
          spellCheck={false}
          accessibilityLabel={t.step3Title}
        />
        {issue ? <Notice tone="danger" text={issue} /> : null}
        <Button
          label={strings.actions.importProvisioning}
          icon="check"
          kind="secondary"
          onPress={() => save()}
          busy={saving}
          disabled={text.trim().length === 0}
        />
      </Step>
      <Button label={strings.actions.cancel} kind="ghost" onPress={onDone} />
    </Card>
  );
}

export function ServersScreen({ onOpenGuide }: { onOpenGuide?: () => void }) {
  const vpn = useVpn();
  const [name, setName] = useState('');
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [addError, setAddError] = useState<string | null>(null);
  const [enrolling, setEnrolling] = useState(false);

  const scanInvite = async () => {
    setAddError(null);
    let text: string;
    try {
      text = await vpn.scanQrCode();
    } catch (e) {
      const code = toVpnError(e).code;
      if (code !== 'SCAN_CANCELLED') {
        setAddError(strings.errors[code]);
      }
      return;
    }
    if (!looksLikeInvite(text)) {
      setAddError(t.notAnInvite);
      return;
    }
    if (!parseInvite(text).ok) {
      setAddError(strings.errors.INVITE_INVALID);
      return;
    }
    setEnrolling(true);
    try {
      await vpn.enrollWithInvite(text, name.trim());
      setName('');
    } catch (e) {
      setAddError(strings.errors[toVpnError(e).code]);
    } finally {
      setEnrolling(false);
    }
  };

  const activeId = vpn.state.status?.activeProfileId ?? null;
  const tunnelBusy = vpn.state.status?.tunnel !== 'down' && vpn.state.status !== null;
  // A complete profile can be re-provisioned (same key) when the server changes or adds a transport.
  const draft = vpn.profiles.find(p => p.id === editing) ?? null;

  const create = async () => {
    setCreating(true);
    setError(null);
    setAddError(null);
    try {
      const p = await vpn.createDraftProfile(name.trim() || t.defaultName);
      setName('');
      setEditing(p.id);
    } catch (e) {
      setError(strings.errors[toVpnError(e).code]);
    } finally {
      setCreating(false);
    }
  };

  const confirmDelete = (profile: Profile) => {
    if (profile.id === activeId && tunnelBusy) {
      setError(t.cannotDeleteActive);
      return;
    }
    Alert.alert(profile.name, t.deleteConfirm, [
      { text: strings.actions.cancel, style: 'cancel' },
      {
        text: strings.actions.delete,
        style: 'destructive',
        onPress: () => {
          vpn.deleteProfile(profile.id).catch(e => setError(strings.errors[toVpnError(e).code]));
        },
      },
    ]);
  };

  const startUpdate = (profile: Profile) => {
    if (profile.id === activeId && tunnelBusy) {
      setError(t.cannotUpdateActive);
      return;
    }
    setError(null);
    setEditing(profile.id);
  };

  const onCardPress = (profile: Profile) => {
    if (!profile.complete) {
      setEditing(profile.id);
    } else if (!tunnelBusy) {
      vpn.selectProfile(profile.id);
    }
  };

  return (
    <Screen title={t.title} subtitle={t.subtitle}>
      {error ? <Notice tone="danger" text={error} /> : null}

      {draft ? <SetupFlow draft={draft} onDone={() => setEditing(null)} /> : null}

      {vpn.profiles.length === 0 && !draft ? (
        <Card style={styles.empty}>
          <View style={styles.emptyIcon}>
            <Icon name="server" size={28} color={colors.textMuted} />
          </View>
          <Text style={styles.emptyText}>{t.empty}</Text>
          {onOpenGuide ? <Button label={t.guideLink} icon="server" kind="secondary" onPress={onOpenGuide} /> : null}
        </Card>
      ) : null}

      {vpn.profiles.map(p => (
        <ProfileCard
          key={p.id}
          profile={p}
          active={p.id === activeId && vpn.state.status?.tunnel === 'up'}
          selected={p.id === vpn.selectedProfile?.id}
          onPress={() => onCardPress(p)}
          onDelete={() => confirmDelete(p)}
          onUpdate={() => startUpdate(p)}
        />
      ))}

      {vpn.available && !draft ? (
        <Card>
          <SectionTitle icon="plus">{strings.actions.addServer}</SectionTitle>
          <Text style={styles.label}>{t.nameLabel}</Text>
          <TextInput
            style={styles.nameInput}
            value={name}
            onChangeText={setName}
            placeholder={t.namePlaceholder}
            placeholderTextColor={colors.textSubtle}
            maxLength={40}
            accessibilityLabel={t.nameLabel}
          />
          <View style={styles.option}>
            <Text style={styles.optionTitle}>{t.inviteTitle}</Text>
            <Text style={styles.stepText}>{t.inviteBody}</Text>
            <Button
              label={enrolling ? t.enrolling : t.scanInvite}
              icon="qr"
              onPress={scanInvite}
              busy={enrolling}
              disabled={creating}
            />
          </View>
          {addError ? <Notice tone="danger" text={addError} /> : null}
          <Divider />
          <View style={styles.option}>
            <Text style={styles.optionTitle}>{t.manualTitle}</Text>
            <Button
              label={strings.actions.continue}
              kind="secondary"
              onPress={create}
              busy={creating}
              disabled={enrolling}
            />
          </View>
          {onOpenGuide ? <Button label={t.guideLink} kind="ghost" onPress={onOpenGuide} /> : null}
        </Card>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  pressed: { opacity: 0.85 },
  profile: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.lg,
    gap: spacing.md,
  },
  profileSelected: { borderColor: colors.accent },
  profileTop: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  profileIcon: {
    width: 44,
    height: 44,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceRaised,
    alignItems: 'center',
    justifyContent: 'center',
  },
  profileIconSelected: { backgroundColor: colors.accentSoft },
  profileText: { flex: 1 },
  profileName: { color: colors.text, fontSize: font.bodyLarge, fontWeight: '700' },
  profileSub: { color: colors.textMuted, fontSize: font.small, marginTop: 2 },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  meta: { color: colors.textMuted, fontSize: font.small, flex: 1 },
  profileActions: { flexDirection: 'row', justifyContent: 'flex-end', gap: spacing.sm },
  updateText: { color: colors.textMuted, fontSize: font.small, fontWeight: '600' },
  deleteBtn: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, minHeight: minTouch - 8, paddingHorizontal: spacing.sm },
  deleteText: { color: colors.danger, fontSize: font.small, fontWeight: '600' },
  step: { flexDirection: 'row', gap: spacing.md },
  stepRail: { alignItems: 'center' },
  stepDot: {
    width: 26,
    height: 26,
    borderRadius: 13,
    borderWidth: 1.5,
    borderColor: colors.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepDotDone: { backgroundColor: colors.accent, borderColor: colors.accent },
  stepNum: { color: colors.textMuted, fontSize: font.small, fontWeight: '700' },
  stepBody: { flex: 1, gap: spacing.sm, paddingBottom: spacing.sm },
  stepTitle: { color: colors.text, fontSize: font.body, fontWeight: '700', marginTop: 3 },
  stepText: { color: colors.textMuted, fontSize: font.small, lineHeight: 20 },
  mono: {
    color: colors.text,
    fontFamily: 'monospace',
    fontSize: font.small,
    backgroundColor: colors.bg,
    padding: spacing.md,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.border,
  },
  input: {
    minHeight: 110,
    color: colors.text,
    backgroundColor: colors.bg,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    padding: spacing.md,
    fontFamily: 'monospace',
    fontSize: font.small,
    textAlignVertical: 'top',
  },
  label: { color: colors.textMuted, fontSize: font.small, fontWeight: '600' },
  option: { gap: spacing.sm },
  optionTitle: { color: colors.text, fontSize: font.body, fontWeight: '700' },
  orPaste: { color: colors.textSubtle, fontSize: font.caption, textAlign: 'center' },
  nameInput: {
    minHeight: minTouch,
    color: colors.text,
    backgroundColor: colors.bg,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    paddingHorizontal: spacing.md,
    fontSize: font.body,
  },
  stealth: { gap: spacing.sm, backgroundColor: colors.bgElevated, borderRadius: radius.md, padding: spacing.md },
  stealthTitle: { color: colors.text, fontSize: font.body, fontWeight: '700' },
  segment: { flexDirection: 'row', backgroundColor: colors.bg, borderRadius: radius.pill, padding: 3 },
  segmentItem: { flex: 1, minHeight: minTouch - 8, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  segmentItemOn: { backgroundColor: colors.accentSoft },
  segmentText: { color: colors.textMuted, fontSize: font.small, fontWeight: '600' },
  segmentTextOn: { color: colors.accent },
  caption: { color: colors.textSubtle, fontSize: font.caption },
  empty: { alignItems: 'center', paddingVertical: spacing.xl },
  emptyIcon: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: colors.surfaceRaised,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyText: { color: colors.textMuted, fontSize: font.body, lineHeight: 22, textAlign: 'center' },
});

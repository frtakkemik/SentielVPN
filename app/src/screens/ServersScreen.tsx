import React, { useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { strings } from '../i18n';
import { Body, Button, Card, Notice, Screen, SectionTitle } from '../ui/components';
import { colors, font, minTouch, radius, spacing } from '../ui/theme';
import { toVpnError } from '../vpn/errors';
import { validateProvisioning } from '../vpn/provisioning';
import type { Profile } from '../vpn/types';
import { useVpn } from '../vpn/VpnContext';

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

function ProfileRow({ profile, active, selected, onPress }: {
  profile: Profile;
  active: boolean;
  selected: boolean;
  onPress: () => void;
}) {
  const badge = active
    ? strings.servers.active
    : profile.complete
      ? strings.servers.ready
      : strings.servers.draft;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      style={[styles.row, selected && styles.rowSelected]}>
      <View style={styles.rowText}>
        <Text style={styles.rowTitle}>{profile.name}</Text>
        <Text style={styles.rowSub}>{profile.endpoint ?? strings.servers.draft}</Text>
      </View>
      <Text style={[styles.badge, profile.complete ? styles.badgeReady : styles.badgeDraft]}>
        {badge}
      </Text>
    </Pressable>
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

  const save = async () => {
    const check = validateProvisioning(text.trim(), draft.publicKey);
    if (!check.ok) {
      setIssue(strings.provisioningIssues[check.issue]);
      return;
    }
    setSaving(true);
    setIssue(null);
    try {
      await vpn.completeProfile(draft.id, text.trim());
      onDone();
    } catch (e) {
      setIssue(strings.errors[toVpnError(e).code]);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card>
      <SectionTitle>{draft.name}</SectionTitle>
      <Text style={styles.step}>{strings.servers.step1Title}</Text>
      <Body muted>{strings.servers.step1Body}</Body>
      <Text style={styles.mono} selectable>
        {draft.publicKey}
      </Text>
      <Button
        label={copied ? strings.actions.copied : strings.actions.copy}
        kind="secondary"
        onPress={copy}
      />
      <Text style={styles.step}>{strings.servers.step2Title}</Text>
      <Text style={styles.mono} selectable>
        {serverCommand(draft)}
      </Text>
      <Text style={styles.step}>{strings.servers.step3Title}</Text>
      <TextInput
        style={styles.input}
        multiline
        value={text}
        onChangeText={setText}
        placeholder={strings.servers.pastePlaceholder}
        placeholderTextColor={colors.textMuted}
        autoCapitalize="none"
        autoCorrect={false}
        // Keeps provisioning text out of keyboard learning/suggestion stores.
        importantForAutofill="no"
        spellCheck={false}
        accessibilityLabel={strings.servers.step3Title}
      />
      {issue ? <Notice tone="danger" text={issue} /> : null}
      <Button
        label={strings.actions.importProvisioning}
        onPress={save}
        busy={saving}
        disabled={text.trim().length === 0}
      />
      <Button label={strings.actions.cancel} kind="secondary" onPress={onDone} />
    </Card>
  );
}

export function ServersScreen() {
  const vpn = useVpn();
  const [name, setName] = useState('');
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const activeId = vpn.state.status?.activeProfileId ?? null;
  const tunnelBusy = vpn.state.status?.tunnel !== 'down' && vpn.state.status !== null;
  const draft = vpn.profiles.find(p => p.id === editing && !p.complete) ?? null;

  const create = async () => {
    setCreating(true);
    setError(null);
    try {
      const p = await vpn.createDraftProfile(name.trim() || 'Sunucu');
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
      setError(strings.servers.cannotDeleteActive);
      return;
    }
    Alert.alert(profile.name, strings.servers.deleteConfirm, [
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

  const onRowPress = (profile: Profile) => {
    if (!profile.complete) {
      setEditing(profile.id);
    } else if (!tunnelBusy) {
      vpn.selectProfile(profile.id);
    }
  };

  return (
    <Screen title={strings.servers.title}>
      {error ? <Notice tone="danger" text={error} /> : null}

      {draft ? <SetupFlow draft={draft} onDone={() => setEditing(null)} /> : null}

      {vpn.profiles.length === 0 ? <Body muted>{strings.servers.empty}</Body> : null}

      {vpn.profiles.map(p => (
        <View key={p.id} style={styles.profileBlock}>
          <ProfileRow
            profile={p}
            active={p.id === activeId && vpn.state.status?.tunnel === 'up'}
            selected={p.id === vpn.selectedProfile?.id}
            onPress={() => onRowPress(p)}
          />
          {p.complete ? (
            <Text style={styles.rowSub}>
              {p.ipv6Egress ? strings.servers.ipv6Yes : strings.servers.ipv6No}
            </Text>
          ) : null}
          <Pressable
            onPress={() => confirmDelete(p)}
            accessibilityRole="button"
            accessibilityLabel={`${strings.actions.delete}: ${p.name}`}
            style={styles.deleteLink}>
            <Text style={styles.deleteText}>{strings.actions.delete}</Text>
          </Pressable>
        </View>
      ))}

      {vpn.available && !draft ? (
        <Card>
          <SectionTitle>{strings.actions.addServer}</SectionTitle>
          <Text style={styles.step}>{strings.servers.nameLabel}</Text>
          <TextInput
            style={styles.nameInput}
            value={name}
            onChangeText={setName}
            placeholder={strings.servers.namePlaceholder}
            placeholderTextColor={colors.textMuted}
            maxLength={40}
            accessibilityLabel={strings.servers.nameLabel}
          />
          <Button label={strings.actions.continue} onPress={create} busy={creating} />
        </Card>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  profileBlock: { gap: spacing.xs },
  row: {
    minHeight: minTouch,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.lg,
    gap: spacing.md,
  },
  rowSelected: { borderColor: colors.accent },
  rowText: { flex: 1 },
  rowTitle: { color: colors.text, fontSize: font.body, fontWeight: '600' },
  rowSub: { color: colors.textMuted, fontSize: font.small },
  badge: { fontSize: font.small, fontWeight: '600' },
  badgeReady: { color: colors.accent },
  badgeDraft: { color: colors.warning },
  step: { color: colors.text, fontSize: font.body, fontWeight: '600' },
  mono: {
    color: colors.text,
    fontFamily: 'monospace',
    fontSize: font.small,
    backgroundColor: colors.bg,
    padding: spacing.md,
    borderRadius: radius.sm,
  },
  input: {
    minHeight: 120,
    color: colors.text,
    backgroundColor: colors.bg,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
    fontFamily: 'monospace',
    fontSize: font.small,
    textAlignVertical: 'top',
  },
  nameInput: {
    minHeight: minTouch,
    color: colors.text,
    backgroundColor: colors.bg,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: spacing.md,
    fontSize: font.body,
  },
  deleteLink: { alignSelf: 'flex-end', minHeight: minTouch, justifyContent: 'center', paddingHorizontal: spacing.md },
  deleteText: { color: colors.danger, fontSize: font.small },
});

import React from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon, type IconName } from './icons';
import { colors, font, minTouch, radius, spacing, toneColor, toneSoft, type Tone } from './theme';

export function Screen({
  title,
  subtitle,
  right,
  children,
}: {
  title: string;
  subtitle?: string;
  right?: React.ReactNode;
  children: React.ReactNode;
}) {
  const insets = useSafeAreaInsets();
  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={[styles.screenContent, { paddingTop: insets.top + spacing.lg }]}
      keyboardShouldPersistTaps="handled">
      <View style={styles.header}>
        <View style={styles.headerText}>
          <Text style={styles.screenTitle} accessibilityRole="header">
            {title}
          </Text>
          {subtitle ? <Text style={styles.screenSubtitle}>{subtitle}</Text> : null}
        </View>
        {right}
      </View>
      {children}
    </ScrollView>
  );
}

/** Header close control for full-screen overlays (Doctor, licences, guides). */
export function CloseButton({ onPress, label }: { onPress: () => void; label: string }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={8}
      style={({ pressed }) => [styles.closeBtn, pressed && styles.buttonPressed]}>
      <Icon name="x" size={20} color={colors.textMuted} />
    </Pressable>
  );
}

export function Card({
  children,
  style,
}: {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  return <View style={[styles.card, style]}>{children}</View>;
}

export function Body({ children, muted }: { children: React.ReactNode; muted?: boolean }) {
  return <Text style={[styles.body, muted && styles.muted]}>{children}</Text>;
}

export function SectionTitle({ children, icon }: { children: React.ReactNode; icon?: IconName }) {
  return (
    <View style={styles.sectionRow}>
      {icon ? <Icon name={icon} size={20} color={colors.textMuted} /> : null}
      <Text style={styles.sectionTitle} accessibilityRole="header">
        {children}
      </Text>
    </View>
  );
}

export function Overline({ children }: { children: React.ReactNode }) {
  return <Text style={styles.overline}>{children}</Text>;
}

type ButtonKind = 'primary' | 'secondary' | 'danger' | 'ghost';

export function Button({
  label,
  onPress,
  kind = 'primary',
  icon,
  disabled,
  busy,
}: {
  label: string;
  onPress: () => void;
  kind?: ButtonKind;
  icon?: IconName;
  disabled?: boolean;
  busy?: boolean;
}) {
  const inactive = disabled || busy;
  const fg =
    kind === 'primary' ? colors.accentText : kind === 'danger' ? colors.danger : colors.text;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!inactive, busy: !!busy }}
      disabled={inactive}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        kind === 'primary' && styles.buttonPrimary,
        kind === 'secondary' && styles.buttonSecondary,
        kind === 'danger' && styles.buttonDanger,
        kind === 'ghost' && styles.buttonGhost,
        inactive && styles.buttonDisabled,
        pressed && styles.buttonPressed,
      ]}>
      {busy ? (
        <ActivityIndicator color={fg} />
      ) : (
        <View style={styles.buttonInner}>
          {icon ? <Icon name={icon} size={18} color={fg} /> : null}
          <Text style={[styles.buttonLabel, { color: fg }]}>{label}</Text>
        </View>
      )}
    </Pressable>
  );
}

export function StatusPill({ label, tone }: { label: string; tone: Tone }) {
  return (
    <View style={[styles.pill, { backgroundColor: toneSoft(tone) }]}>
      <View style={[styles.pillDot, { backgroundColor: toneColor(tone) }]} />
      <Text style={[styles.pillText, { color: toneColor(tone) }]}>{label}</Text>
    </View>
  );
}

export type CheckStatus = 'pass' | 'fail' | 'unknown' | 'info';

const checkTone: Record<CheckStatus, Tone> = {
  pass: 'accent',
  fail: 'danger',
  unknown: 'warning',
  info: 'neutral',
};
const checkIcon: Record<CheckStatus, IconName> = {
  pass: 'check',
  fail: 'x',
  unknown: 'alert',
  info: 'info',
};

/** A labelled measured value with an honest status badge. */
export function CheckRow({
  label,
  value,
  status,
  note,
  icon,
}: {
  label: string;
  value: string;
  status: CheckStatus;
  note?: string;
  icon?: IconName;
}) {
  const tone = checkTone[status];
  return (
    <View style={styles.checkRow} accessible accessibilityLabel={`${label}: ${value}`}>
      <View style={[styles.checkBadge, { backgroundColor: toneSoft(tone) }]}>
        <Icon name={icon ?? checkIcon[status]} size={16} color={toneColor(tone)} strokeWidth={2.2} />
      </View>
      <View style={styles.checkText}>
        <Text style={styles.checkLabel}>{label}</Text>
        <Text style={styles.checkValue} selectable>
          {value}
        </Text>
        {note ? <Text style={styles.checkNote}>{note}</Text> : null}
      </View>
    </View>
  );
}

export function Divider() {
  return <View style={styles.divider} />;
}

export function Notice({ text, tone = 'warning' }: { text: string; tone?: Tone }) {
  return (
    <View
      style={[styles.notice, { backgroundColor: toneSoft(tone), borderColor: toneColor(tone) }]}
      accessibilityRole="alert">
      <Icon name={tone === 'danger' ? 'alert' : 'info'} size={18} color={toneColor(tone)} />
      <Text style={styles.noticeText}>{text}</Text>
    </View>
  );
}

/** Tappable navigation row inside a card. */
export function ListRow({
  icon,
  title,
  subtitle,
  right,
  onPress,
}: {
  icon: IconName;
  title: string;
  subtitle?: string;
  right?: React.ReactNode;
  onPress?: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole={onPress ? 'button' : undefined}
      style={({ pressed }) => [styles.listRow, pressed && onPress && styles.buttonPressed]}>
      <View style={styles.listIcon}>
        <Icon name={icon} size={20} color={colors.textMuted} />
      </View>
      <View style={styles.listText}>
        <Text style={styles.listTitle}>{title}</Text>
        {subtitle ? <Text style={styles.listSubtitle}>{subtitle}</Text> : null}
      </View>
      {right ?? (onPress ? <Icon name="chevronRight" size={18} color={colors.textSubtle} /> : null)}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  closeBtn: {
    width: minTouch,
    height: minTouch,
    borderRadius: minTouch / 2,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  screenContent: { paddingHorizontal: spacing.lg, paddingBottom: spacing.xxxl, gap: spacing.md },
  header: { flexDirection: 'row', alignItems: 'center', marginBottom: spacing.sm, gap: spacing.md },
  headerText: { flex: 1 },
  screenTitle: { color: colors.text, fontSize: font.headline, fontWeight: '700', letterSpacing: -0.3 },
  screenSubtitle: { color: colors.textMuted, fontSize: font.small, marginTop: spacing.xxs },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.lg,
    gap: spacing.md,
  },
  body: { color: colors.text, fontSize: font.body, lineHeight: 22 },
  muted: { color: colors.textMuted },
  sectionRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  sectionTitle: { color: colors.text, fontSize: font.bodyLarge, fontWeight: '700' },
  overline: {
    color: colors.textSubtle,
    fontSize: font.caption,
    fontWeight: '700',
    letterSpacing: 1,
    textTransform: 'uppercase',
  },
  button: {
    minHeight: minTouch + 4,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.xl,
    alignItems: 'center',
    justifyContent: 'center',
  },
  buttonInner: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  buttonPrimary: { backgroundColor: colors.accent },
  buttonSecondary: { backgroundColor: colors.surfaceRaised, borderWidth: 1, borderColor: colors.borderStrong },
  buttonDanger: { backgroundColor: colors.dangerSoft, borderWidth: 1, borderColor: colors.danger },
  buttonGhost: { backgroundColor: 'transparent' },
  buttonDisabled: { opacity: 0.45 },
  buttonPressed: { opacity: 0.75 },
  buttonLabel: { fontSize: font.body, fontWeight: '700' },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs + 2,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs + 2,
    borderRadius: radius.pill,
  },
  pillDot: { width: 8, height: 8, borderRadius: 4 },
  pillText: { fontSize: font.caption, fontWeight: '700' },
  checkRow: { flexDirection: 'row', gap: spacing.md, alignItems: 'flex-start', paddingVertical: spacing.xs },
  checkBadge: { width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center', marginTop: 2 },
  checkText: { flex: 1, gap: 2 },
  checkLabel: { color: colors.textMuted, fontSize: font.small },
  checkValue: { color: colors.text, fontSize: font.body, fontWeight: '600' },
  checkNote: { color: colors.textSubtle, fontSize: font.small, lineHeight: 18 },
  divider: { height: 1, backgroundColor: colors.border },
  notice: {
    flexDirection: 'row',
    gap: spacing.sm,
    alignItems: 'flex-start',
    borderWidth: 1,
    padding: spacing.md,
    borderRadius: radius.md,
  },
  noticeText: { flex: 1, color: colors.text, fontSize: font.small, lineHeight: 20 },
  listRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: minTouch },
  listIcon: {
    width: 38,
    height: 38,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceRaised,
    alignItems: 'center',
    justifyContent: 'center',
  },
  listText: { flex: 1 },
  listTitle: { color: colors.text, fontSize: font.body, fontWeight: '600' },
  listSubtitle: { color: colors.textMuted, fontSize: font.small, marginTop: 2 },
});

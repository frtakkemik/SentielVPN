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
import { colors, font, minTouch, radius, spacing } from './theme';

export function Screen({ title, children }: { title: string; children: React.ReactNode }) {
  const insets = useSafeAreaInsets();
  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={[styles.screenContent, { paddingTop: insets.top + spacing.lg }]}
      keyboardShouldPersistTaps="handled">
      <Text style={styles.screenTitle} accessibilityRole="header">
        {title}
      </Text>
      {children}
    </ScrollView>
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

export function SectionTitle({ children }: { children: React.ReactNode }) {
  return (
    <Text style={styles.sectionTitle} accessibilityRole="header">
      {children}
    </Text>
  );
}

type ButtonKind = 'primary' | 'secondary' | 'danger';

export function Button({
  label,
  onPress,
  kind = 'primary',
  disabled,
  busy,
}: {
  label: string;
  onPress: () => void;
  kind?: ButtonKind;
  disabled?: boolean;
  busy?: boolean;
}) {
  const inactive = disabled || busy;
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
        inactive && styles.buttonDisabled,
        pressed && styles.buttonPressed,
      ]}>
      {busy ? (
        <ActivityIndicator color={kind === 'primary' ? colors.accentText : colors.text} />
      ) : (
        <Text
          style={[
            styles.buttonLabel,
            kind === 'primary' ? styles.buttonLabelPrimary : styles.buttonLabelOther,
          ]}>
          {label}
        </Text>
      )}
    </Pressable>
  );
}

export type CheckStatus = 'pass' | 'fail' | 'unknown' | 'info';

const checkColor: Record<CheckStatus, string> = {
  pass: colors.accent,
  fail: colors.danger,
  unknown: colors.warning,
  info: colors.neutral,
};

/** A labelled measured value with an honest status dot. */
export function CheckRow({
  label,
  value,
  status,
  note,
}: {
  label: string;
  value: string;
  status: CheckStatus;
  note?: string;
}) {
  return (
    <View style={styles.checkRow} accessible accessibilityLabel={`${label}: ${value}`}>
      <View style={[styles.dot, { backgroundColor: checkColor[status] }]} />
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

export function Notice({ text, tone = 'warning' }: { text: string; tone?: 'warning' | 'danger' | 'info' }) {
  const color =
    tone === 'danger' ? colors.danger : tone === 'warning' ? colors.warning : colors.neutral;
  return (
    <View style={[styles.notice, { borderColor: color }]} accessibilityRole="alert">
      <Text style={styles.body}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  screenContent: { padding: spacing.lg, paddingBottom: spacing.xxl, gap: spacing.md },
  screenTitle: { color: colors.text, fontSize: font.hero, fontWeight: '700', marginBottom: spacing.sm },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.lg,
    gap: spacing.md,
  },
  body: { color: colors.text, fontSize: font.body, lineHeight: 22 },
  muted: { color: colors.textMuted },
  sectionTitle: { color: colors.text, fontSize: font.title, fontWeight: '600' },
  button: {
    minHeight: minTouch,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.xl,
    alignItems: 'center',
    justifyContent: 'center',
  },
  buttonPrimary: { backgroundColor: colors.accent },
  buttonSecondary: { backgroundColor: colors.surfaceRaised, borderWidth: 1, borderColor: colors.border },
  buttonDanger: { backgroundColor: colors.surfaceRaised, borderWidth: 1, borderColor: colors.danger },
  buttonDisabled: { opacity: 0.5 },
  buttonPressed: { opacity: 0.8 },
  buttonLabel: { fontSize: font.body, fontWeight: '600' },
  buttonLabelPrimary: { color: colors.accentText },
  buttonLabelOther: { color: colors.text },
  checkRow: { flexDirection: 'row', gap: spacing.md, alignItems: 'flex-start', paddingVertical: spacing.xs },
  dot: { width: 10, height: 10, borderRadius: 5, marginTop: 6 },
  checkText: { flex: 1, gap: 2 },
  checkLabel: { color: colors.textMuted, fontSize: font.small },
  checkValue: { color: colors.text, fontSize: font.body },
  checkNote: { color: colors.textMuted, fontSize: font.small },
  notice: { borderLeftWidth: 4, backgroundColor: colors.surface, padding: spacing.md, borderRadius: radius.sm },
});

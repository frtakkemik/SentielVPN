import type { VpnPhase } from '../vpn/types';

/**
 * Dark-first palette. Text colors meet WCAG AA against `bg` and `surface`.
 * Accent is used sparingly: it must mean "protected", so it never decorates.
 */
export const colors = {
  bg: '#070B12',
  bgElevated: '#0B111B',
  surface: '#111925',
  surfaceRaised: '#172131',
  border: '#1F2A3B',
  borderStrong: '#2B3A50',
  text: '#EAF0F6',
  textMuted: '#93A3B5',
  textSubtle: '#6B7C90',
  accent: '#3DDC97',
  accentSoft: 'rgba(61, 220, 151, 0.14)',
  accentText: '#04150D',
  info: '#5AB0FF',
  warning: '#F5C451',
  warningSoft: 'rgba(245, 196, 81, 0.14)',
  danger: '#FF6B6B',
  dangerSoft: 'rgba(255, 107, 107, 0.14)',
  neutral: '#7F8EA0',
  neutralSoft: 'rgba(127, 142, 160, 0.14)',
};

export const spacing = { xxs: 2, xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32, xxxl: 48 };
export const radius = { sm: 8, md: 14, lg: 20, xl: 28, pill: 999 };
export const font = {
  caption: 12,
  small: 13,
  body: 15,
  bodyLarge: 17,
  title: 20,
  headline: 26,
  display: 32,
};
export const minTouch = 48;

export type Tone = 'accent' | 'warning' | 'danger' | 'neutral' | 'info';

export function toneColor(tone: Tone): string {
  return tone === 'accent'
    ? colors.accent
    : tone === 'warning'
      ? colors.warning
      : tone === 'danger'
        ? colors.danger
        : tone === 'info'
          ? colors.info
          : colors.neutral;
}

export function toneSoft(tone: Tone): string {
  return tone === 'accent'
    ? colors.accentSoft
    : tone === 'warning'
      ? colors.warningSoft
      : tone === 'danger'
        ? colors.dangerSoft
        : colors.neutralSoft;
}

export function phaseTone(phase: VpnPhase): Tone {
  switch (phase) {
    case 'verified':
      return 'accent';
    case 'connected':
      // Green means "verified protected" only; an up tunnel awaiting (or failing) the
      // in-tunnel check is information, not reassurance.
      return 'info';
    case 'connecting':
    case 'disconnecting':
    case 'reconnecting':
    case 'permissionRequired':
      return 'warning';
    case 'failed':
      return 'danger';
    case 'disconnected':
    case 'notConfigured':
      return 'neutral';
  }
}

export function phaseColor(phase: VpnPhase): string {
  return toneColor(phaseTone(phase));
}

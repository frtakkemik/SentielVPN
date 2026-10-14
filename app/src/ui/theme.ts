import type { VpnPhase } from '../vpn/types';

/** Dark-first palette. Text colors meet WCAG AA against `bg` and `surface`. */
export const colors = {
  bg: '#0B1016',
  surface: '#141B24',
  surfaceRaised: '#1B2430',
  border: '#263241',
  text: '#E8EDF2',
  textMuted: '#9AA8B6',
  accent: '#4FD1A5',
  accentText: '#062018',
  warning: '#F2C14E',
  danger: '#FF7A7A',
  neutral: '#7F8EA0',
};

export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 };
export const radius = { sm: 8, md: 12, lg: 20, pill: 999 };
export const font = { small: 13, body: 15, title: 20, hero: 26 };
export const minTouch = 48;

export function phaseColor(phase: VpnPhase): string {
  switch (phase) {
    case 'verified':
    case 'connected':
      return colors.accent;
    case 'connecting':
    case 'disconnecting':
    case 'reconnecting':
    case 'permissionRequired':
      return colors.warning;
    case 'failed':
      return colors.danger;
    case 'disconnected':
    case 'notConfigured':
      return colors.neutral;
  }
}

import React from 'react';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import { colors } from './theme';

/** 24×24 stroke icons drawn for this app (no third-party icon font). */
export type IconName =
  | 'shield'
  | 'shieldCheck'
  | 'shieldAlert'
  | 'power'
  | 'server'
  | 'home'
  | 'proof'
  | 'settings'
  | 'check'
  | 'x'
  | 'alert'
  | 'clock'
  | 'lock'
  | 'globe'
  | 'chevronRight'
  | 'arrowDown'
  | 'arrowUp'
  | 'copy'
  | 'trash'
  | 'plus'
  | 'info'
  | 'eyeOff'
  | 'key'
  | 'qr';

export function Icon({
  name,
  size = 22,
  color = colors.text,
  strokeWidth = 1.8,
}: {
  name: IconName;
  size?: number;
  color?: string;
  strokeWidth?: number;
}) {
  const p = {
    stroke: color,
    strokeWidth,
    fill: 'none',
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
  };
  const shield = 'M12 3l7.5 3v5.6c0 4.5-3.1 8.4-7.5 9.4-4.4-1-7.5-4.9-7.5-9.4V6L12 3z';
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" accessibilityElementsHidden importantForAccessibility="no">
      {name === 'shield' ? <Path d={shield} {...p} /> : null}
      {name === 'shieldCheck' ? (
        <>
          <Path d={shield} {...p} />
          <Path d="M8.8 12.2l2.2 2.2 4.2-4.6" {...p} />
        </>
      ) : null}
      {name === 'shieldAlert' ? (
        <>
          <Path d={shield} {...p} />
          <Path d="M12 8.5v4" {...p} />
          <Path d="M12 15.8h.01" {...p} />
        </>
      ) : null}
      {name === 'power' ? (
        <>
          <Path d="M12 3.5v8" {...p} />
          <Path d="M7.1 6.6a7 7 0 109.8 0" {...p} />
        </>
      ) : null}
      {name === 'server' ? (
        <>
          <Rect x="3.5" y="4" width="17" height="6.5" rx="2" {...p} />
          <Rect x="3.5" y="13.5" width="17" height="6.5" rx="2" {...p} />
          <Path d="M7.5 7.25h.01M7.5 16.75h.01" {...p} />
        </>
      ) : null}
      {name === 'home' ? (
        <>
          <Path d="M4 10.5L12 4l8 6.5V19a1 1 0 01-1 1h-4.5v-5.5h-5V20H5a1 1 0 01-1-1v-8.5z" {...p} />
        </>
      ) : null}
      {name === 'proof' ? (
        <>
          <Path d="M8 4h8l3 3v12a1 1 0 01-1 1H6a1 1 0 01-1-1V5a1 1 0 011-1h2" {...p} />
          <Path d="M8.5 12.5l2.2 2.2 4.6-4.8" {...p} />
        </>
      ) : null}
      {name === 'settings' ? (
        <>
          <Circle cx="12" cy="12" r="3" {...p} />
          <Path
            d="M19.4 13.5a7.7 7.7 0 000-3l2-1.6-2-3.4-2.4 1a7.6 7.6 0 00-2.6-1.5L14 2.5h-4l-.4 2.5A7.6 7.6 0 007 6.5l-2.4-1-2 3.4 2 1.6a7.7 7.7 0 000 3l-2 1.6 2 3.4 2.4-1a7.6 7.6 0 002.6 1.5l.4 2.5h4l.4-2.5a7.6 7.6 0 002.6-1.5l2.4 1 2-3.4-2-1.6z"
            {...p}
          />
        </>
      ) : null}
      {name === 'check' ? <Path d="M5 12.5l4.5 4.5L19 7.5" {...p} /> : null}
      {name === 'x' ? <Path d="M6 6l12 12M18 6L6 18" {...p} /> : null}
      {name === 'alert' ? (
        <>
          <Path d="M12 4l9 16H3l9-16z" {...p} />
          <Path d="M12 10v4M12 17h.01" {...p} />
        </>
      ) : null}
      {name === 'clock' ? (
        <>
          <Circle cx="12" cy="12" r="8.5" {...p} />
          <Path d="M12 7.5V12l3 2" {...p} />
        </>
      ) : null}
      {name === 'lock' ? (
        <>
          <Rect x="5" y="10.5" width="14" height="9.5" rx="2" {...p} />
          <Path d="M8 10.5V8a4 4 0 018 0v2.5" {...p} />
        </>
      ) : null}
      {name === 'globe' ? (
        <>
          <Circle cx="12" cy="12" r="8.5" {...p} />
          <Path d="M3.5 12h17M12 3.5c2.4 2.4 3.5 5.2 3.5 8.5s-1.1 6.1-3.5 8.5c-2.4-2.4-3.5-5.2-3.5-8.5S9.6 5.9 12 3.5z" {...p} />
        </>
      ) : null}
      {name === 'chevronRight' ? <Path d="M9.5 6l6 6-6 6" {...p} /> : null}
      {name === 'arrowDown' ? <Path d="M12 5v14M6.5 13.5L12 19l5.5-5.5" {...p} /> : null}
      {name === 'arrowUp' ? <Path d="M12 19V5M6.5 10.5L12 5l5.5 5.5" {...p} /> : null}
      {name === 'copy' ? (
        <>
          <Rect x="8.5" y="8.5" width="11" height="11" rx="2" {...p} />
          <Path d="M15.5 8.5V6a1.5 1.5 0 00-1.5-1.5H6A1.5 1.5 0 004.5 6v8A1.5 1.5 0 006 15.5h2.5" {...p} />
        </>
      ) : null}
      {name === 'trash' ? (
        <>
          <Path d="M4.5 7h15M9.5 7V5h5v2M6.5 7l1 12.5h9l1-12.5" {...p} />
        </>
      ) : null}
      {name === 'plus' ? <Path d="M12 5v14M5 12h14" {...p} /> : null}
      {name === 'info' ? (
        <>
          <Circle cx="12" cy="12" r="8.5" {...p} />
          <Path d="M12 11v5.5M12 8h.01" {...p} />
        </>
      ) : null}
      {name === 'eyeOff' ? (
        <>
          <Path d="M3 3l18 18M10.6 6.2A9.8 9.8 0 0112 6c5 0 8.5 4.5 9.5 6-.5.8-1.5 2.1-2.9 3.3M6.6 7.7C4.6 9 3.2 10.9 2.5 12c1 1.5 4.5 6 9.5 6 1.5 0 2.8-.4 4-1" {...p} />
        </>
      ) : null}
      {name === 'key' ? (
        <>
          <Circle cx="8" cy="15" r="4" {...p} />
          <Path d="M11 12l8.5-8.5M16.5 6.5l2 2M14 9l2 2" {...p} />
        </>
      ) : null}
      {name === 'qr' ? (
        <>
          <Rect x="4" y="4" width="6" height="6" rx="1" {...p} />
          <Rect x="14" y="4" width="6" height="6" rx="1" {...p} />
          <Rect x="4" y="14" width="6" height="6" rx="1" {...p} />
          <Path d="M14 14h2v2h-2zM18 18h2v2h-2zM18 14h2M14 18v2" {...p} />
        </>
      ) : null}
    </Svg>
  );
}

import React, { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, Pressable, StyleSheet, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import type { VpnPhase } from '../vpn/types';
import { Icon } from './icons';
import { colors, phaseTone, toneColor, toneSoft } from './theme';

const SIZE = 216;
const STROKE = 6;
const R = (SIZE - STROKE) / 2 - 10;
const CIRC = 2 * Math.PI * R;

function useReduceMotion(): boolean {
  const [reduce, setReduce] = useState(false);
  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled().then(setReduce).catch(() => {});
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduce);
    return () => sub.remove();
  }, []);
  return reduce;
}

/**
 * The single primary control. Its look is driven only by the derived phase:
 * a spinning arc while work is in progress, a full ring only when protected.
 */
export function PowerButton({
  phase,
  label,
  disabled,
  onPress,
}: {
  phase: VpnPhase;
  label: string;
  disabled?: boolean;
  onPress: () => void;
}) {
  const reduceMotion = useReduceMotion();
  const tone = phaseTone(phase);
  const color = toneColor(tone);
  const busy = phase === 'connecting' || phase === 'disconnecting' || phase === 'reconnecting';
  const protectedNow = phase === 'connected' || phase === 'verified';

  const spin = useRef(new Animated.Value(0)).current;
  const breathe = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!busy || reduceMotion) {
      spin.stopAnimation();
      spin.setValue(0);
      return;
    }
    const loop = Animated.loop(
      Animated.timing(spin, { toValue: 1, duration: 1400, easing: Easing.linear, useNativeDriver: true }),
    );
    loop.start();
    return () => loop.stop();
  }, [busy, reduceMotion, spin]);

  useEffect(() => {
    if (phase !== 'verified' || reduceMotion) {
      breathe.stopAnimation();
      breathe.setValue(0);
      return;
    }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(breathe, { toValue: 1, duration: 1800, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
        Animated.timing(breathe, { toValue: 0, duration: 1800, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [phase, reduceMotion, breathe]);

  const rotate = spin.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] });
  const haloScale = breathe.interpolate({ inputRange: [0, 1], outputRange: [1, 1.06] });
  const haloOpacity = breathe.interpolate({ inputRange: [0, 1], outputRange: [0.55, 0.95] });
  const haloStyle = {
    backgroundColor: toneSoft(tone),
    opacity: protectedNow ? haloOpacity : 0.35,
    transform: [{ scale: haloScale }],
  };

  return (
    <View style={styles.wrap}>
      <Animated.View style={[styles.halo, haloStyle]} />
      <Animated.View style={[styles.ring, busy ? { transform: [{ rotate }] } : null]}>
        <Svg width={SIZE} height={SIZE}>
          <Circle cx={SIZE / 2} cy={SIZE / 2} r={R} stroke={colors.border} strokeWidth={STROKE} fill="none" />
          <Circle
            cx={SIZE / 2}
            cy={SIZE / 2}
            r={R}
            stroke={color}
            strokeWidth={STROKE}
            strokeLinecap="round"
            fill="none"
            strokeDasharray={busy ? `${CIRC * 0.28} ${CIRC}` : protectedNow ? undefined : `${CIRC * 0.02} ${CIRC * 0.04}`}
            rotation={-90}
            originX={SIZE / 2}
            originY={SIZE / 2}
          />
        </Svg>
      </Animated.View>
      <Pressable
        onPress={onPress}
        disabled={disabled}
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityState={{ disabled: !!disabled, busy }}
        style={({ pressed }) => [
          styles.core,
          { borderColor: protectedNow ? color : colors.borderStrong },
          pressed && styles.pressed,
          disabled && styles.disabled,
        ]}>
        <Icon name={phase === 'verified' ? 'shieldCheck' : protectedNow ? 'shield' : phase === 'failed' ? 'shieldAlert' : 'power'} size={56} color={color} strokeWidth={1.6} />
      </Pressable>
    </View>
  );
}

const CORE = 148;

const styles = StyleSheet.create({
  wrap: { width: SIZE, height: SIZE, alignItems: 'center', justifyContent: 'center', alignSelf: 'center' },
  halo: { position: 'absolute', width: SIZE - 8, height: SIZE - 8, borderRadius: SIZE },
  ring: { position: 'absolute', width: SIZE, height: SIZE },
  core: {
    width: CORE,
    height: CORE,
    borderRadius: CORE / 2,
    backgroundColor: colors.surfaceRaised,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: { transform: [{ scale: 0.97 }] },
  disabled: { opacity: 0.5 },
});

import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';

import { Icon, type IconName } from '@/presentation/components/icon';
import { UntangleMark } from '@/presentation/components/untangle-mark';
import { useTheme } from '@/presentation/hooks/use-theme';
import { radius } from '@/presentation/theme/tokens';

const SIZE = 132;

export type OrbMode = 'speaking' | 'listening' | 'thinking' | 'still';

const ICONS: Partial<Record<OrbMode, IconName>> = {
  listening: 'mic',
  thinking: 'ellipsis-horizontal',
};

/**
 * The call's only visual: a soft circle that breathes while the guide speaks and ripples while
 * it listens. With reduced motion, or once the call is over, it stays still. Decorative.
 */
export function VoiceOrb({ mode }: { mode: OrbMode }) {
  const { colors } = useTheme();
  const reduceMotion = useReducedMotion();
  const wave = useSharedValue(0);
  const moving = !reduceMotion && (mode === 'speaking' || mode === 'listening');

  useEffect(() => {
    if (!moving) {
      cancelAnimation(wave);
      wave.set(0);
      return;
    }
    wave.set(0);
    wave.set(
      withRepeat(
        withTiming(1, {
          duration: mode === 'speaking' ? 1400 : 1800,
          easing: Easing.inOut(Easing.sin),
        }),
        -1,
        mode === 'speaking',
      ),
    );
    return () => cancelAnimation(wave);
  }, [moving, mode, wave]);

  const haloStyle = useAnimatedStyle(() => {
    const value = wave.get();
    return mode === 'listening'
      ? { opacity: 0.55 * (1 - value), transform: [{ scale: 1 + value * 0.35 }] }
      : { opacity: 0.35 + value * 0.25, transform: [{ scale: 1.04 + value * 0.08 }] };
  });

  const icon = ICONS[mode];

  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={styles.wrap}>
      <Animated.View style={[styles.halo, { backgroundColor: colors.primarySoft }, haloStyle]} />
      <View
        style={[
          styles.orb,
          { backgroundColor: colors.primary, boxShadow: `0 16px 40px ${colors.primaryGlow}` },
        ]}>
        {icon ? <Icon name={icon} size={40} color="onPrimary" /> : <UntangleMark size={52} />}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    alignItems: 'center',
    height: SIZE * 1.5,
    justifyContent: 'center',
    width: SIZE * 1.5,
  },
  halo: {
    borderRadius: radius.pill,
    height: SIZE,
    position: 'absolute',
    width: SIZE,
  },
  orb: {
    alignItems: 'center',
    borderRadius: radius.pill,
    height: SIZE,
    justifyContent: 'center',
    width: SIZE,
  },
});

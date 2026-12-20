import { useEffect } from 'react';
import { StyleSheet, View, type ViewStyle } from 'react-native';
import Animated, {
  cancelAnimation,
  Easing,
  type SharedValue,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';

import { useTheme } from '@/presentation/hooks/use-theme';

/** One round of twinkles, during which each sparkle shines once. */
const ROUND_MS = 4200;

/** Around the panel's edges, never over the words. `at` is when each one shines. */
const SPARKLES: { at: number; size: number; place: ViewStyle }[] = [
  { at: 0.05, size: 14, place: { right: 92, top: 16 } },
  { at: 0.2, size: 12, place: { left: 26, bottom: 48 } },
  { at: 0.35, size: 9, place: { right: 124, top: 30 } },
  { at: 0.5, size: 16, place: { right: 34, bottom: 52 } },
  { at: 0.65, size: 9, place: { right: 14, top: 70 } },
  { at: 0.8, size: 10, place: { left: '45%', bottom: 44 } },
  { at: 0.92, size: 9, place: { right: 84, bottom: 60 } },
];

function Sparkle({
  at,
  size,
  place,
  clock,
}: (typeof SPARKLES)[number] & { clock: SharedValue<number> }) {
  const { colors } = useTheme();
  const style = useAnimatedStyle(() => {
    // How far this sparkle is from its moment, going round the clock: 0 there, 0.5 opposite.
    const away = Math.abs(((clock.get() - at + 1.5) % 1) - 0.5);
    const shine = Math.pow(Math.cos(away * Math.PI), 4);
    return {
      opacity: 0.15 + shine * 0.85,
      transform: [{ scale: 0.5 + shine * 0.5 }, { rotate: `${shine * 30}deg` }],
    };
  });
  return (
    <Animated.View style={[styles.sparkle, place, style]}>
      <Svg width={size} height={size} viewBox="0 0 24 24">
        <Path
          d="M12 0C13 8 16 11 24 12C16 13 13 16 12 24C11 16 8 13 0 12C8 11 11 8 12 0Z"
          fill={colors.glitter}
        />
      </Svg>
    </Animated.View>
  );
}

/** A few small sparkles that twinkle softly, one after another. Decorative; fills its parent. */
export function Glitter({ running }: { running: boolean }) {
  const clock = useSharedValue(0);

  useEffect(() => {
    if (!running) {
      return;
    }
    clock.set(0);
    clock.set(withRepeat(withTiming(1, { duration: ROUND_MS, easing: Easing.linear }), -1));
    return () => cancelAnimation(clock);
  }, [clock, running]);

  return (
    <View
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={StyleSheet.absoluteFill}>
      {SPARKLES.map((sparkle) => (
        <Sparkle key={sparkle.at} {...sparkle} clock={clock} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  sparkle: {
    position: 'absolute',
  },
});

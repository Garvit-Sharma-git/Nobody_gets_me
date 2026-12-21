import { StyleSheet, View } from 'react-native';
import Animated, { interpolate, useAnimatedStyle } from 'react-native-reanimated';
import Svg, { Circle, Path } from 'react-native-svg';

import { useAmbientLoop } from '@/presentation/hooks/use-ambient-loop';
import type { TimeOfDay } from '@/presentation/lib/dates';
import { skies } from '@/presentation/theme/skies';

const ORB = 64;
/** How tall the hills are, so the words can keep clear of them. */
export const HILLS_HEIGHT = 64;

/** The view behind the thought for today: a sun or moon drifting over quiet hills. Decorative. */
export function SkyScene({ time }: { time: TimeOfDay }) {
  const sky = skies[time];
  const drift = useAmbientLoop(6000);
  const orbStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: interpolate(drift.get(), [0, 1], [3, -3]) }],
  }));
  const haloStyle = useAnimatedStyle(() => ({
    opacity: interpolate(drift.get(), [0, 1], [0.14, 0.26]),
    transform: [{ scale: interpolate(drift.get(), [0, 1], [0.92, 1.08]) }],
  }));
  return (
    <View
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={StyleSheet.absoluteFill}>
      <Animated.View style={[styles.orb, orbStyle]}>
        <Animated.View style={[StyleSheet.absoluteFill, haloStyle]}>
          <Svg width={ORB} height={ORB} viewBox="0 0 64 64">
            <Circle cx={32} cy={32} r={30} fill={sky.orb} />
          </Svg>
        </Animated.View>
        <Svg width={ORB} height={ORB} viewBox="0 0 64 64">
          {time === 'evening' ? (
            <Path d="M36 15 A17 17 0 1 0 49 38 A14 14 0 0 1 36 15 Z" fill={sky.orb} />
          ) : (
            <Circle cx={32} cy={32} r={16} fill={sky.orb} />
          )}
        </Svg>
      </Animated.View>
      <View style={styles.hills}>
        <Svg width="100%" height="100%" viewBox="0 0 340 64" preserveAspectRatio="none">
          <Path
            d="M0 34 C50 8 96 10 150 30 C204 50 262 14 340 22 L340 64 L0 64 Z"
            fill={sky.farHill}
          />
          <Path
            d="M0 52 C60 34 120 40 176 50 C232 60 286 34 340 44 L340 64 L0 64 Z"
            fill={sky.nearHill}
          />
        </Svg>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  orb: {
    height: ORB,
    position: 'absolute',
    right: 12,
    top: 4,
    width: ORB,
  },
  hills: {
    bottom: 0,
    height: HILLS_HEIGHT,
    left: 0,
    position: 'absolute',
    right: 0,
  },
});

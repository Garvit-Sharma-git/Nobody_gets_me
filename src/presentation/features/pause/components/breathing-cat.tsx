import { StyleSheet, View } from 'react-native';
import Animated, {
  interpolate,
  type SharedValue,
  useAnimatedStyle,
  useSharedValue,
} from 'react-native-reanimated';
import Svg, { Ellipse, Path, Rect } from 'react-native-svg';

import { useTheme } from '@/presentation/hooks/use-theme';
import { radius } from '@/presentation/theme/tokens';

/**
 * A round, sleepy cat that breathes: it swells a little as `breath` goes to 1 and settles as it
 * goes back to 0, with a soft glow around it. Without `breath` it simply sits still. It's
 * decoration, never named and never speaking, so it hides from screen readers.
 */
export function BreathingCat({ size, breath }: { size: number; breath?: SharedValue<number> }) {
  const { colors } = useTheme();
  const still = useSharedValue(0);
  const value = breath ?? still;

  const bodyStyle = useAnimatedStyle(() => ({
    transform: [
      { scaleX: interpolate(value.get(), [0, 1], [1, 1.06]) },
      { scaleY: interpolate(value.get(), [0, 1], [1, 1.1]) },
    ],
  }));
  const glowStyle = useAnimatedStyle(() => ({
    opacity: interpolate(value.get(), [0, 1], [0.45, 0.9]),
    transform: [{ scale: interpolate(value.get(), [0, 1], [0.82, 1.08]) }],
  }));

  return (
    <View
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[styles.frame, { height: size, width: size }]}>
      {breath ? (
        <Animated.View
          style={[
            StyleSheet.absoluteFill,
            styles.glow,
            { backgroundColor: colors.mint },
            glowStyle,
          ]}
        />
      ) : null}
      <Animated.View style={[styles.body, bodyStyle]}>
        <Svg width={size} height={size} viewBox="0 0 120 120">
          {/* Tail, curled around the side. */}
          <Path
            d="M98 98 C114 96 118 80 108 72"
            stroke={colors.furShade}
            strokeWidth={9}
            strokeLinecap="round"
            fill="none"
          />
          {/* Ears, then the loaf of a body. */}
          <Path
            d="M28 54 L34 22 Q36 18 40 21 L58 40 Z"
            fill={colors.fur}
            stroke={colors.furShade}
            strokeWidth={2.5}
            strokeLinejoin="round"
          />
          <Path
            d="M92 54 L86 22 Q84 18 80 21 L62 40 Z"
            fill={colors.fur}
            stroke={colors.furShade}
            strokeWidth={2.5}
            strokeLinejoin="round"
          />
          <Path d="M35 42 L38 28 L48 38 Z" fill={colors.rose} />
          <Path d="M85 42 L82 28 L72 38 Z" fill={colors.rose} />
          <Rect
            x={14}
            y={34}
            width={92}
            height={74}
            rx={36}
            fill={colors.fur}
            stroke={colors.furShade}
            strokeWidth={2.5}
          />
          {/* Stripes on the forehead. */}
          <Path
            d="M54 40 L55 48 M60 38 L60 47 M66 40 L65 48"
            stroke={colors.furShade}
            strokeWidth={3}
            strokeLinecap="round"
          />
          {/* Closed, contented eyes. */}
          <Path
            d="M38 64 Q45 71 52 64 M68 64 Q75 71 82 64"
            stroke={colors.text}
            strokeWidth={3.2}
            strokeLinecap="round"
            fill="none"
          />
          <Ellipse cx={36} cy={77} rx={7} ry={4.5} fill={colors.rose} />
          <Ellipse cx={84} cy={77} rx={7} ry={4.5} fill={colors.rose} />
          {/* Nose and a small smile. */}
          <Path d="M56 72 Q60 70 64 72 L60 76 Z" fill={colors.nose} />
          <Path
            d="M60 76 Q57 81 53 79 M60 76 Q63 81 67 79"
            stroke={colors.textMuted}
            strokeWidth={2}
            strokeLinecap="round"
            fill="none"
          />
          {/* Front paws. */}
          <Ellipse
            cx={46}
            cy={106}
            rx={10}
            ry={6}
            fill={colors.fur}
            stroke={colors.furShade}
            strokeWidth={2.5}
          />
          <Ellipse
            cx={74}
            cy={106}
            rx={10}
            ry={6}
            fill={colors.fur}
            stroke={colors.furShade}
            strokeWidth={2.5}
          />
        </Svg>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  frame: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  glow: {
    borderRadius: radius.pill,
  },
  // The cat grows from where it sits, not from its middle.
  body: {
    transformOrigin: 'bottom',
  },
});

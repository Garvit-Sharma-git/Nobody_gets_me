import { useId } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Defs, RadialGradient, Stop } from 'react-native-svg';

import { useTheme } from '@/presentation/hooks/use-theme';
import type { ColorName } from '@/presentation/theme/colors';

const GLOWS: { cx: number; cy: number; r: number; color: ColorName }[] = [
  { cx: 94, cy: 4, r: 60, color: 'peach' },
  { cx: 2, cy: 30, r: 46, color: 'lavender' },
  { cx: 16, cy: 86, r: 42, color: 'mint' },
];

/**
 * Soft pastel glows behind a screen. Static on purpose: moving full-screen backgrounds can
 * cause motion sickness. The glows stay in the upper part so the bottom buttons sit on calm,
 * plain background.
 */
export function AmbientBackground() {
  const { colors } = useTheme();
  const id = useId().replace(/[^a-zA-Z0-9]/g, '');

  return (
    <View
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={StyleSheet.absoluteFill}>
      <Svg width="100%" height="100%" viewBox="0 0 100 180" preserveAspectRatio="xMidYMid slice">
        <Defs>
          {GLOWS.map((glow, index) => (
            <RadialGradient
              key={glow.color}
              id={`${id}glow${index}`}
              cx={glow.cx}
              cy={glow.cy}
              r={glow.r}
              gradientUnits="userSpaceOnUse">
              <Stop offset="0" stopColor={colors[glow.color]} stopOpacity={0.85} />
              <Stop offset="1" stopColor={colors[glow.color]} stopOpacity={0} />
            </RadialGradient>
          ))}
        </Defs>
        {GLOWS.map((glow, index) => (
          <Circle
            key={glow.color}
            cx={glow.cx}
            cy={glow.cy}
            r={glow.r}
            fill={`url(#${id}glow${index})`}
          />
        ))}
      </Svg>
    </View>
  );
}

import { useId, type ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Defs, RadialGradient, Rect, Stop } from 'react-native-svg';

import { useTheme } from '@/presentation/hooks/use-theme';
import { elevation, radius } from '@/presentation/theme/tokens';

/**
 * The deep teal panel for the one thing a screen is about, in the same colour as onboarding's
 * stage. Its glow is still. Text on it uses the `onStage` colours.
 */
export function HeroPanel({
  children,
  style,
  base,
  glow,
}: {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  /** Other colours for the panel and its glow, dark enough for the `onStage` text colours. */
  base?: string;
  glow?: string;
}) {
  const { colors } = useTheme();
  const id = `hero${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  return (
    <View style={[styles.shadow, { boxShadow: elevation.lifted }]}>
      <View style={[styles.panel, { backgroundColor: base ?? colors.stage }, style]}>
        <View
          pointerEvents="none"
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          style={StyleSheet.absoluteFill}>
          <Svg width="100%" height="100%">
            <Defs>
              <RadialGradient id={id} cx="88%" cy="0%" r="95%">
                <Stop offset="0" stopColor={glow ?? colors.stageGlow} stopOpacity={0.95} />
                <Stop offset="1" stopColor={glow ?? colors.stageGlow} stopOpacity={0} />
              </RadialGradient>
            </Defs>
            <Rect width="100%" height="100%" fill={`url(#${id})`} />
          </Svg>
        </View>
        {children}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  shadow: {
    borderRadius: radius.xl,
  },
  panel: {
    borderRadius: radius.xl,
    overflow: 'hidden',
  },
});

import { useId, type ReactNode } from 'react';
import { StyleSheet, useWindowDimensions, View, type ViewProps } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Defs, RadialGradient, Rect, Stop } from 'react-native-svg';

import { useTheme } from '@/presentation/hooks/use-theme';
import { spacing } from '@/presentation/theme/tokens';

/** What the rest of a scene's screen needs: the top bar, the words, the buttons and the gaps. */
const AROUND_THE_STAGE = 376;

/**
 * The room that's left for a scene, within reason. Below the minimum, the page scrolls instead.
 * `besides` is any more room the screen needs around the scene, such as a brand line or a taller
 * headline.
 */
export function useStageHeight(besides = 0): number {
  const { height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const left = height - insets.top - insets.bottom - AROUND_THE_STAGE - besides;
  return Math.round(Math.min(420, Math.max(260, left)));
}

/** The deep teal panel onboarding's scenes play on. The glow is still; only the scene moves. */
export function Stage({ children, style, ...rest }: ViewProps & { children: ReactNode }) {
  const { colors } = useTheme();
  const id = `stage${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  return (
    <View style={[styles.stage, { backgroundColor: colors.stage }, style]} {...rest}>
      <View pointerEvents="none" style={StyleSheet.absoluteFill}>
        <Svg width="100%" height="100%">
          <Defs>
            <RadialGradient id={id} cx="80%" cy="0%" r="90%">
              <Stop offset="0" stopColor={colors.stageGlow} stopOpacity={0.9} />
              <Stop offset="1" stopColor={colors.stageGlow} stopOpacity={0} />
            </RadialGradient>
          </Defs>
          <Rect width="100%" height="100%" fill={`url(#${id})`} />
        </Svg>
      </View>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  stage: {
    borderRadius: spacing.xl,
    marginHorizontal: -spacing.sm,
    overflow: 'hidden',
  },
});

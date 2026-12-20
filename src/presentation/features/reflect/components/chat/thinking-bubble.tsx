import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  cancelAnimation,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';

import { useTheme } from '@/presentation/hooks/use-theme';
import { radius, spacing } from '@/presentation/theme/tokens';

function Dot({ delay }: { delay: number }) {
  const { colors } = useTheme();
  const reduceMotion = useReducedMotion();
  const glow = useSharedValue(0.35);

  useEffect(() => {
    if (reduceMotion) {
      return;
    }
    const timer = setTimeout(
      () => glow.set(withRepeat(withTiming(1, { duration: 600 }), -1, true)),
      delay,
    );
    return () => {
      clearTimeout(timer);
      cancelAnimation(glow);
    };
  }, [delay, glow, reduceMotion]);

  const style = useAnimatedStyle(() => ({ opacity: glow.get() }));
  return <Animated.View style={[styles.dot, { backgroundColor: colors.textMuted }, style]} />;
}

/** The guide is reading or thinking. */
export function ThinkingBubble() {
  const { colors } = useTheme();
  return (
    <View
      testID="thinking"
      accessible
      accessibilityLabel="The guide is thinking"
      style={[styles.bubble, { backgroundColor: colors.surface, borderColor: colors.border }]}>
      <Dot delay={0} />
      <Dot delay={150} />
      <Dot delay={300} />
    </View>
  );
}

const styles = StyleSheet.create({
  bubble: {
    alignSelf: 'flex-start',
    borderBottomLeftRadius: radius.sm,
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    flexDirection: 'row',
    gap: spacing.xs + 2,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
  },
  dot: {
    borderRadius: radius.pill,
    height: 8,
    width: 8,
  },
});

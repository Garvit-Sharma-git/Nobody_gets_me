import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';

import { ONBOARDING_STEPS, type OnboardingStep, STEP_LABELS } from '@/domain/onboarding/steps';
import { ThemedText } from '@/presentation/components/themed-text';
import { useTheme } from '@/presentation/hooks/use-theme';
import { motion, radius, spacing } from '@/presentation/theme/tokens';

const WIDTH = 132;

/**
 * How far along onboarding is: five steps, with the name of this one under the bar. It picks up
 * where the last screen left it and slides on, forward or back.
 */
export function StepProgress({ step }: { step: OnboardingStep }) {
  const { colors } = useTheme();
  const reduceMotion = useReducedMotion();
  const current = ONBOARDING_STEPS.indexOf(step) + 1;
  const total = ONBOARDING_STEPS.length;
  const progress = useSharedValue((reduceMotion ? current : current - 1) / total);

  useEffect(() => {
    const target = current / total;
    progress.set(reduceMotion ? target : withSpring(target, motion.spring));
  }, [current, progress, reduceMotion, total]);

  const fill = useAnimatedStyle(() => ({
    transform: [{ translateX: (progress.get() - 1) * WIDTH }],
  }));

  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={`Step ${current} of ${total}: ${STEP_LABELS[step]}`}
      accessibilityValue={{ min: 0, max: total, now: current }}
      style={styles.wrap}>
      <View style={[styles.track, { backgroundColor: colors.border }]}>
        <Animated.View style={[styles.fill, { backgroundColor: colors.primary }, fill]} />
      </View>
      <ThemedText testID="step-label" variant="overline" color="textMuted">
        {STEP_LABELS[step].toUpperCase()}
      </ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    alignItems: 'center',
    gap: spacing.xs,
  },
  track: {
    borderRadius: radius.pill,
    height: 6,
    overflow: 'hidden',
    width: WIDTH,
  },
  fill: {
    borderRadius: radius.pill,
    height: 6,
    width: WIDTH,
  },
});

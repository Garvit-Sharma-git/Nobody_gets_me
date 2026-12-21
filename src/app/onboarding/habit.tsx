import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { useOnboardingStore } from '@/composition/stores';
import type { Habit } from '@/domain/onboarding/types';
import { Button } from '@/presentation/components/button';
import { FadeIn } from '@/presentation/components/fade-in';
import { ThemedText } from '@/presentation/components/themed-text';
import { OnboardingScreen } from '@/presentation/features/onboarding/components/onboarding-screen';
import { OptionRow } from '@/presentation/features/onboarding/components/option-row';
import { HABITS } from '@/presentation/features/onboarding/content';
import { useGoToStep } from '@/presentation/features/onboarding/navigation';
import { spacing } from '@/presentation/theme/tokens';

const ORDER = Object.keys(HABITS) as Habit[];

/** Optional: what the person usually does. It words the next screen and is never saved. */
export default function HabitScreen() {
  const goTo = useGoToStep();
  const keepHabit = useOnboardingStore((state) => state.setHabit);
  const [habit, setHabit] = useState<Habit | null>(() => useOnboardingStore.getState().habit);

  return (
    <OnboardingScreen
      step="habit"
      footer={
        <>
          <Button
            testID="habit-done"
            label={habit ? 'Continue' : 'Skip'}
            haptic="confirm"
            onPress={() => {
              keepHabit(habit);
              goTo('evening');
            }}
          />
          <ThemedText variant="caption" color="textMuted" style={styles.centered}>
            Only shapes the next screen. We don’t save it.
          </ThemedText>
        </>
      }>
      <FadeIn order={0} style={styles.header}>
        <ThemedText variant="title" accessibilityRole="header">
          What do you usually do?
        </ThemedText>
        <ThemedText color="textMuted">When someone leaves you confused.</ThemedText>
      </FadeIn>
      <View accessibilityRole="radiogroup" style={styles.options}>
        {ORDER.map((id, index) => (
          <FadeIn key={id} order={index + 1}>
            <OptionRow
              testID={`habit-${id}`}
              role="radio"
              label={HABITS[id].label}
              icon={HABITS[id].icon}
              tint={HABITS[id].tint}
              selected={habit === id}
              onSelect={() => setHabit(habit === id ? null : id)}
            />
          </FadeIn>
        ))}
      </View>
    </OnboardingScreen>
  );
}

const styles = StyleSheet.create({
  header: {
    gap: spacing.xs,
  },
  options: {
    gap: spacing.sm + spacing.xs,
  },
  centered: {
    textAlign: 'center',
  },
});

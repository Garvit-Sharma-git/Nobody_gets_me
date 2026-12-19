import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { FadeIn } from '@/components/fade-in';
import { ThemedText } from '@/components/themed-text';
import { OnboardingScreen } from '@/features/onboarding/components/onboarding-screen';
import { OptionRow } from '@/features/onboarding/components/option-row';
import { HABITS, type Habit } from '@/features/onboarding/content';
import { useGoToStep } from '@/features/onboarding/navigation';
import { useOnboardingStore } from '@/features/onboarding/store';
import { spacing } from '@/theme/tokens';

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
              goTo('ready');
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

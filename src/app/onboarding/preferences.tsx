import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { useOnboardingStore } from '@/composition/stores';
import { type Interest, INTERESTS } from '@/domain/clarity/taxonomy';
import { Button } from '@/presentation/components/button';
import { FadeIn } from '@/presentation/components/fade-in';
import { ThemedText } from '@/presentation/components/themed-text';
import { OnboardingScreen } from '@/presentation/features/onboarding/components/onboarding-screen';
import { OptionRow } from '@/presentation/features/onboarding/components/option-row';
import { INTEREST_LOOK } from '@/presentation/features/onboarding/content';
import { useGoToStep } from '@/presentation/features/onboarding/navigation';
import { spacing } from '@/presentation/theme/tokens';

const ORDER = Object.keys(INTERESTS) as Interest[];

/**
 * Optional: what the person would like help with. It only decides which starter prompts show
 * first, and which example card closes onboarding.
 */
export default function PreferencesScreen() {
  const goTo = useGoToStep();
  const setInterests = useOnboardingStore((state) => state.setInterests);
  const [picked, setPicked] = useState<Interest[]>(() => useOnboardingStore.getState().interests);

  return (
    <OnboardingScreen
      step="preferences"
      footer={
        <>
          <Button
            testID="preferences-done"
            label={picked.length > 0 ? 'Continue' : 'Skip'}
            haptic="confirm"
            onPress={() => {
              setInterests(picked);
              goTo('habit');
            }}
          />
          <ThemedText variant="caption" color="textMuted" style={styles.centered}>
            Picks your starter prompts. Stays on this phone.
          </ThemedText>
        </>
      }>
      <FadeIn order={0} style={styles.header}>
        <ThemedText variant="title" accessibilityRole="header">
          What would you like help with?
        </ThemedText>
        <ThemedText color="textMuted">Pick any that fit.</ThemedText>
      </FadeIn>
      <View accessibilityLabel="What you’d like help with" style={styles.options}>
        {ORDER.map((id, index) => {
          const selected = picked.includes(id);
          return (
            <FadeIn key={id} order={index + 1}>
              <OptionRow
                testID={`interest-${id}`}
                role="checkbox"
                label={INTERESTS[id].label}
                icon={INTEREST_LOOK[id].icon}
                tint={INTEREST_LOOK[id].tint}
                selected={selected}
                onSelect={() =>
                  setPicked(selected ? picked.filter((item) => item !== id) : [...picked, id])
                }
              />
            </FadeIn>
          );
        })}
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

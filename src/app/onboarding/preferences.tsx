import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { Chip } from '@/components/chip';
import { FadeIn } from '@/components/fade-in';
import { ThemedText } from '@/components/themed-text';
import { OnboardingScreen } from '@/features/onboarding/components/onboarding-screen';
import { useOnboardingStore } from '@/features/onboarding/store';
import { INTERESTS, type Interest } from '@/features/reflect/taxonomy';
import { spacing } from '@/theme/tokens';

const ORDER = Object.keys(INTERESTS) as Interest[];

/**
 * Screen three of three, and optional: what the person would like help with. It only decides
 * which starter prompts show first. Finishing opens Home through the route guards.
 */
export default function PreferencesScreen() {
  const complete = useOnboardingStore((state) => state.complete);
  const [picked, setPicked] = useState<Interest[]>([]);

  return (
    <OnboardingScreen
      step="preferences"
      footer={
        <Button
          testID="preferences-done"
          label={picked.length > 0 ? 'Continue' : 'Skip for now'}
          haptic="success"
          onPress={() => complete(picked)}
        />
      }>
      <FadeIn order={0} style={styles.header}>
        <ThemedText variant="title" accessibilityRole="header">
          What would you like help with?
        </ThemedText>
        <ThemedText color="textMuted">Optional. Pick any that fit.</ThemedText>
      </FadeIn>
      <FadeIn order={1}>
        <View accessibilityLabel="What you’d like help with" style={styles.chips}>
          {ORDER.map((id) => {
            const selected = picked.includes(id);
            return (
              <Chip
                key={id}
                testID={`interest-${id}`}
                role="checkbox"
                label={INTERESTS[id].label}
                selected={selected}
                onSelect={() =>
                  setPicked(selected ? picked.filter((item) => item !== id) : [...picked, id])
                }
              />
            );
          })}
        </View>
      </FadeIn>
    </OnboardingScreen>
  );
}

const styles = StyleSheet.create({
  header: {
    gap: spacing.xs,
  },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
});

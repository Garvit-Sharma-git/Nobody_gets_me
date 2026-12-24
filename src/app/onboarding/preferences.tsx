import { useState } from 'react';
import { StyleSheet } from 'react-native';

import { useOnboardingStore } from '@/composition/stores';
import { onboarding } from '@/composition/use-cases';
import type { Interest } from '@/domain/clarity/taxonomy';
import { Button } from '@/presentation/components/button';
import { FadeIn } from '@/presentation/components/fade-in';
import { ThemedText } from '@/presentation/components/themed-text';
import { InterestOptions } from '@/presentation/features/onboarding/components/interest-options';
import { OnboardingScreen } from '@/presentation/features/onboarding/components/onboarding-screen';
import { SaveProblem } from '@/presentation/features/onboarding/components/save-problem';
import { useGoToStep } from '@/presentation/features/onboarding/navigation';
import { useSave } from '@/presentation/features/onboarding/use-save';
import { spacing } from '@/presentation/theme/tokens';

/**
 * Optional: what tends to get stuck in their head, up to three. It picks the starter prompts in
 * a new chat and the example card, and can be changed in Settings. It goes on only once the
 * account has saved it; if it can't, the picks stay as they are, with Retry.
 */
export default function PreferencesScreen() {
  const goTo = useGoToStep();
  const [picked, setPicked] = useState<Interest[]>(() => useOnboardingStore.getState().interests);
  const save = useSave();

  const next = () =>
    void save.run(
      () => onboarding.chooseInterests(picked),
      () => goTo('support'),
    );

  return (
    <OnboardingScreen
      step="preferences"
      footer={
        save.failed ? (
          <SaveProblem onRetry={save.retry} saving={save.saving} />
        ) : picked.length > 0 ? (
          <>
            <FadeIn>
              <ThemedText
                testID="interests-confirm"
                variant="caption"
                color="textMuted"
                style={styles.centered}>
                Your experience will start with what matters to you.
              </ThemedText>
            </FadeIn>
            <Button
              testID="preferences-done"
              label={save.saving ? 'Saving…' : 'Continue'}
              haptic="confirm"
              disabled={save.saving}
              onPress={next}
            />
          </>
        ) : (
          <Button
            testID="preferences-done"
            variant="quiet"
            label={save.saving ? 'Saving…' : 'Skip for now'}
            disabled={save.saving}
            onPress={next}
          />
        )
      }>
      <FadeIn order={0} style={styles.header}>
        <ThemedText variant="title" accessibilityRole="header">
          What tends to get stuck in your head?
        </ThemedText>
        <ThemedText color="textMuted">Pick up to three you’d like more clarity around.</ThemedText>
      </FadeIn>
      <InterestOptions picked={picked} onChange={setPicked} />
    </OnboardingScreen>
  );
}

const styles = StyleSheet.create({
  header: {
    gap: spacing.xs,
  },
  centered: {
    textAlign: 'center',
  },
});

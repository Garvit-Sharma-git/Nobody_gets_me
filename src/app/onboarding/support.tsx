import { useState } from 'react';
import { StyleSheet } from 'react-native';

import { useOnboardingStore } from '@/composition/stores';
import { onboarding } from '@/composition/use-cases';
import type { SupportMode } from '@/domain/onboarding/types';
import { Button } from '@/presentation/components/button';
import { FadeIn } from '@/presentation/components/fade-in';
import { ThemedText } from '@/presentation/components/themed-text';
import { OnboardingScreen } from '@/presentation/features/onboarding/components/onboarding-screen';
import { SaveProblem } from '@/presentation/features/onboarding/components/save-problem';
import { SupportOptions } from '@/presentation/features/onboarding/components/support-options';
import { useGoToStep } from '@/presentation/features/onboarding/navigation';
import { useSave } from '@/presentation/features/onboarding/use-save';
import { spacing } from '@/presentation/theme/tokens';

/**
 * Optional: what helps most when something's bothering them. Every new Clarity Session takes a
 * copy, and the AI follows it on every turn of that session; the safety rules always come first.
 * It goes on only once the account has saved it, and can be changed in Settings.
 */
export default function SupportScreen() {
  const goTo = useGoToStep();
  const [mode, setMode] = useState<SupportMode | null>(
    () => useOnboardingStore.getState().supportMode,
  );
  const save = useSave();

  const next = () =>
    void save.run(
      () => onboarding.chooseSupportMode(mode),
      () => goTo('preview'),
    );

  return (
    <OnboardingScreen
      step="support"
      footer={
        save.failed ? (
          <SaveProblem onRetry={save.retry} saving={save.saving} />
        ) : (
          <Button
            testID="support-done"
            variant={mode ? 'primary' : 'quiet'}
            label={save.saving ? 'Saving…' : mode ? 'Continue' : 'Skip for now'}
            haptic={mode ? 'confirm' : undefined}
            disabled={save.saving}
            onPress={next}
          />
        )
      }>
      <FadeIn order={0} style={styles.header}>
        <ThemedText variant="title" accessibilityRole="header">
          When something is bothering you, what helps most?
        </ThemedText>
        <ThemedText color="textMuted">No right answer. Choose what feels most like you.</ThemedText>
      </FadeIn>
      <SupportOptions mode={mode} onChange={setMode} />
    </OnboardingScreen>
  );
}

const styles = StyleSheet.create({
  header: {
    gap: spacing.xs,
  },
});

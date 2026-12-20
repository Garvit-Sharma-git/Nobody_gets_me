import { useCanGoBack } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import type { OnboardingStep } from '@/domain/onboarding/steps';
import { AppScreen } from '@/presentation/components/app-screen';
import { BackButton } from '@/presentation/components/back-button';
import { StepProgress } from '@/presentation/features/onboarding/components/step-progress';
import { DOUBLE_TAP_MS } from '@/presentation/lib/double-tap';
import { spacing } from '@/presentation/theme/tokens';

type OnboardingScreenProps = {
  /** Current step, or `null` for screens outside onboarding's steps, which show no progress. */
  step: OnboardingStep | null;
  children: ReactNode;
  footer?: ReactNode;
  showBack?: boolean;
  /** The top-right action, such as Skip. */
  right?: ReactNode;
};

/** The app frame for onboarding's screens. */
export function OnboardingScreen({
  step,
  right,
  children,
  footer,
  showBack = true,
}: OnboardingScreenProps) {
  const canGoBack = useCanGoBack() && showBack;
  const [openedAt] = useState(() => Date.now());

  return (
    <AppScreen
      left={canGoBack ? <BackButton /> : null}
      center={step ? <StepProgress step={step} /> : null}
      right={right}
      footer={
        footer ? (
          // Every step's buttons sit in the same place, and a screen takes touches while it's still
          // sliding in. So for a moment this swallows them, and a double tap can't answer the next
          // step too.
          <View
            testID="onboarding-footer"
            onStartShouldSetResponderCapture={() => Date.now() - openedAt < DOUBLE_TAP_MS}
            style={styles.footer}>
            {footer}
          </View>
        ) : null
      }>
      {children}
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  footer: {
    gap: spacing.sm,
  },
});

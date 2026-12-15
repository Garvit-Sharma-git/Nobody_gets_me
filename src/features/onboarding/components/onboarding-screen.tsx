import { useCanGoBack } from 'expo-router';
import type { ReactNode } from 'react';

import { AppScreen } from '@/components/app-screen';
import { BackButton } from '@/components/back-button';
import type { OnboardingStep } from '@/features/onboarding/steps';

type OnboardingScreenProps = {
  /** Current step, or `null` for screens outside onboarding's three steps. */
  step: OnboardingStep | null;
  children: ReactNode;
  footer?: ReactNode;
  showBack?: boolean;
  /** Vertically centre short content, as on the welcome screen. */
  centered?: boolean;
  /** Full-screen layer drawn above everything, such as the finishing celebration. */
  overlay?: ReactNode;
};

/** The app frame for onboarding's screens. */
export function OnboardingScreen({
  children,
  footer,
  showBack = true,
  centered = false,
  overlay,
}: OnboardingScreenProps) {
  const canGoBack = useCanGoBack() && showBack;
  return (
    <AppScreen
      left={canGoBack ? <BackButton /> : null}
      footer={footer}
      overlay={overlay}
      centered={centered}>
      {children}
    </AppScreen>
  );
}

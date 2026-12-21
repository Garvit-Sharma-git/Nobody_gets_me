import { useRouter } from 'expo-router';

import type { OnboardingStep } from '@/domain/onboarding/steps';

/** The screen for each step. */
export const STEP_HREF = {
  welcome: '/onboarding',
  try: '/onboarding/try',
  promise: '/onboarding/promise',
  preferences: '/onboarding/preferences',
  habit: '/onboarding/habit',
  evening: '/onboarding/evening',
  ready: '/onboarding/ready',
} as const satisfies Record<OnboardingStep, string>;

/**
 * Moves forward through onboarding; a quick second tap can't open a step twice. Finishing happens
 * through the route guards.
 */
export function useGoToStep(): (step: OnboardingStep) => void {
  const router = useRouter();
  return (step) => router.navigate(STEP_HREF[step]);
}

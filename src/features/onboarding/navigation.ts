import { useRouter } from 'expo-router';

import { STEP_HREF, type OnboardingStep } from '@/features/onboarding/steps';

/**
 * Moves forward through onboarding; a quick second tap can't open a step twice. Finishing happens
 * through the route guards.
 */
export function useGoToStep(): (step: OnboardingStep) => void {
  const router = useRouter();
  return (step) => router.navigate(STEP_HREF[step]);
}

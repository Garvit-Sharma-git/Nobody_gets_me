import { useRouter } from 'expo-router';

import { useOnboardingStore } from '@/composition/stores';
import { onboarding } from '@/composition/use-cases';
import { AgeStep } from '@/presentation/features/account/components/age-step';

/**
 * Before any account: a birth month and year. Someone under 18 is kindly turned away before they
 * give an email, and the date is never kept. Someone 18 or older goes on to the quick exercise.
 * Nobody is signed in yet, so the outcome stays on the phone until the account is made.
 */
export default function AgeScreen() {
  const router = useRouter();
  return (
    <AgeStep
      onAdult={() => {
        // A new account starts onboarding from the beginning, even on a phone that finished it
        // before.
        useOnboardingStore.getState().reset();
        void onboarding.confirmAdult().then(() => router.push('/auth/try'));
      }}
      // The guards then show the under-18 screen, with help lines.
      onUnder={onboarding.blockAsUnderage}
    />
  );
}

import { useState } from 'react';

import PreferencesScreen from '@/app/onboarding/preferences';
import PromiseScreen from '@/app/onboarding/promise';
import { auth } from '@/composition/auth';
import { useOnboardingStore } from '@/composition/stores';
import { onboarding } from '@/composition/use-cases';
import { resumeStep } from '@/domain/onboarding/steps';
import { CONSENT_STILL_VALID_FROM } from '@/domain/privacy/notice';
import { AgeStep } from '@/presentation/features/account/components/age-step';
import { useSave } from '@/presentation/features/onboarding/use-save';
import { useAuthUser } from '@/presentation/hooks/use-auth';

/**
 * Where onboarding opens, shown in place rather than redirected to, because the route guards swap
 * this group in during the same render, before a redirect could run:
 * - the age step, for anyone signed in whose account doesn't say they're 18 or older, such as
 *   someone new from Google's log-in, so nobody reaches the app without it, however they signed in;
 * - the questions, for someone who agreed to the promise and then closed the app;
 * - otherwise the promise step, which is also where returning people agree to a new notice.
 * Where to resume is decided once, so the screen never changes underneath later steps.
 */
export default function OnboardingStart() {
  const [startAt] = useState(() =>
    resumeStep(useOnboardingStore.getState(), CONSENT_STILL_VALID_FROM),
  );
  const user = useAuthUser();
  const ageKnown =
    useOnboardingStore((state) => state.adultConfirmedAt !== null) || !!user?.adultConfirmedAt;
  const age = useSave();

  if (!ageKnown) {
    return (
      <AgeStep
        saving={age.saving}
        failed={age.failed}
        // Only the outcome goes to the account, which makes its record now.
        onAdult={() => void age.run(onboarding.confirmAdult)}
        onUnder={() => {
          // Blocked on this phone at once. A Google account this sign-in just made is deleted and
          // signed out; an established one is never deleted by itself, and the under-18 screen
          // offers its own way to do that.
          onboarding.blockAsUnderage();
          if (user?.newAccount) {
            void auth.discardNewAccount();
          }
        }}
      />
    );
  }
  if (startAt === 'preferences') {
    return <PreferencesScreen />;
  }
  return <PromiseScreen />;
}

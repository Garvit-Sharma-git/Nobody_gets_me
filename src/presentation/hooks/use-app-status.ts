import { useOnboardingStore } from '@/composition/stores';
import { getAppStatus } from '@/domain/onboarding/steps';
import type { AppStatus } from '@/domain/onboarding/types';
import { CONSENT_STILL_VALID_FROM } from '@/domain/privacy/notice';
import { useAuthUser } from '@/presentation/hooks/use-auth';

/** Whether to show signing in, onboarding, the app, or the under-18 screen. */
export function useAppStatus(): AppStatus {
  const signedIn = useAuthUser() !== null;
  return useOnboardingStore((state) => getAppStatus(state, CONSENT_STILL_VALID_FROM, signedIn));
}

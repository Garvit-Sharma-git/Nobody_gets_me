import { useOnboardingStore } from '@/composition/stores';
import { getAppStatus } from '@/domain/onboarding/steps';
import type { AppStatus } from '@/domain/onboarding/types';
import { PRIVACY_NOTICE_VERSION } from '@/domain/privacy/notice';
import { useAuthUser } from '@/presentation/hooks/use-auth';

/** Whether to show signing in, onboarding, the app, or the under-18 screen. */
export function useAppStatus(): AppStatus {
  const signedIn = useAuthUser() !== null;
  return useOnboardingStore((state) => getAppStatus(state, PRIVACY_NOTICE_VERSION, signedIn));
}

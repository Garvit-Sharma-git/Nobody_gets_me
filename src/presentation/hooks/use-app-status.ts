import { useOnboardingStore } from '@/composition/stores';
import { getAppStatus } from '@/domain/onboarding/steps';
import type { AppStatus } from '@/domain/onboarding/types';
import { PRIVACY_NOTICE_VERSION } from '@/domain/privacy/notice';

/** Whether to show onboarding, the app, or the under-18 screen. */
export function useAppStatus(): AppStatus {
  return useOnboardingStore((state) => getAppStatus(state, PRIVACY_NOTICE_VERSION));
}

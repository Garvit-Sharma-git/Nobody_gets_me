import type { AppStatus, OnboardingData } from '@/features/onboarding/types';

/**
 * Three short screens, and no sign-up before the first session:
 * 1. welcome explains what the app does, in three steps;
 * 2. promise sets expectations (not a therapist, not a companion, not a judge), and records
 *    the 18+ confirmation, privacy consent and the safety note in one tap;
 * 3. preferences asks, optionally, what the person would like help with.
 */
export const ONBOARDING_STEPS = ['welcome', 'promise', 'preferences'] as const;

export type OnboardingStep = (typeof ONBOARDING_STEPS)[number];

export const STEP_HREF = {
  welcome: '/onboarding',
  promise: '/onboarding/promise',
  preferences: '/onboarding/preferences',
} as const satisfies Record<OnboardingStep, string>;

/** True once everything the promise step records is on file for the current notice. */
export function isPromiseKept(data: OnboardingData, noticeVersion: string): boolean {
  return (
    data.adultConfirmedAt !== null &&
    data.privacyConsent?.version === noticeVersion &&
    data.safetyAcknowledgedAt !== null
  );
}

export function getAppStatus(data: OnboardingData, noticeVersion: string): AppStatus {
  if (data.ageBlockedAt !== null) {
    return 'blocked';
  }
  return data.completedAt !== null && isPromiseKept(data, noticeVersion) ? 'ready' : 'onboarding';
}

/**
 * Where onboarding should open. Someone who finished before, for example before a new privacy
 * notice was published, goes straight to the promise step to agree again.
 */
export function resumeStep(data: OnboardingData, noticeVersion: string): OnboardingStep {
  const kept = isPromiseKept(data, noticeVersion);
  if (data.completedAt === null) {
    return kept ? 'preferences' : 'welcome';
  }
  return kept ? 'welcome' : 'promise';
}

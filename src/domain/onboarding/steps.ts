import type { AppStatus, OnboardingData } from '@/domain/onboarding/types';

/**
 * After signing up or logging in, short and hands-on:
 * 1. welcome shows the problem and lets the person untangle it;
 * 2. try is a quick go at the app's one big idea: what you know and what you're guessing;
 * 3. promise sets expectations (not a therapist, not a companion, not a judge), and records
 *    the 18+ confirmation, privacy consent and the safety note in one tap;
 * 4. preferences asks, optionally, what the person would like help with;
 * 5. habit asks, optionally, what they usually do; it shapes the next screen and isn't saved;
 * 6. evening offers the evening call, at a time they pick; it stays off unless they say yes;
 * 7. ready shows an example card that fits their answers, and opens the first session.
 * Nothing is asked about the person until they've agreed to the promise step.
 */
export const ONBOARDING_STEPS = [
  'welcome',
  'try',
  'promise',
  'preferences',
  'habit',
  'evening',
  'ready',
] as const;

export type OnboardingStep = (typeof ONBOARDING_STEPS)[number];

/** What's on file before onboarding has begun. */
export const initialOnboardingData: OnboardingData = {
  adultConfirmedAt: null,
  ageBlockedAt: null,
  privacyConsent: null,
  safetyAcknowledgedAt: null,
  completedAt: null,
  interests: [],
};

/** True once everything the promise step records is on file for the current notice. */
export function isPromiseKept(data: OnboardingData, noticeVersion: string): boolean {
  return (
    data.adultConfirmedAt !== null &&
    data.privacyConsent?.version === noticeVersion &&
    data.safetyAcknowledgedAt !== null
  );
}

export function getAppStatus(
  data: OnboardingData,
  noticeVersion: string,
  signedIn: boolean,
): AppStatus {
  if (data.ageBlockedAt !== null) {
    return 'blocked';
  }
  if (!signedIn) {
    return 'signed-out';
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

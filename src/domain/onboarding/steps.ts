import type { AccountSetup, AppStatus, OnboardingData } from '@/domain/onboarding/types';
import { noticeAtLeast } from '@/domain/privacy/notice';

/**
 * Before an account, on the way to signing up: the hook, the age check, and a quick exercise
 * that shows the app's one big idea, what you know and what you're guessing, with made-up words.
 *
 * Then, signed in, onboarding's own six steps, which the progress bar counts:
 * 1. promise says what the app does and doesn't do, and records consent to the privacy notice;
 * 2. preferences asks, optionally, what tends to get stuck in their head (up to three);
 * 3. support asks, optionally, what helps most, which shapes every turn of a session;
 * 4. preview shows an example Clarity Card that fits their answers;
 * 5. evening offers the evening call, at a time they pick; it stays off unless they say yes;
 * 6. ready opens the first session, or Home.
 * Nothing is asked about the person until they've agreed to the promise step. There are no plans
 * in onboarding: Plus, once it launches, comes after a first real card (docs/plans.md).
 */
export const ONBOARDING_STEPS = [
  'promise',
  'preferences',
  'support',
  'preview',
  'evening',
  'ready',
] as const;

export type OnboardingStep = (typeof ONBOARDING_STEPS)[number];

/** What the progress bar calls each step. */
export const STEP_LABELS: Record<OnboardingStep, string> = {
  promise: 'Consent',
  preferences: 'Interests',
  support: 'Support',
  preview: 'Your Card',
  evening: 'Evening',
  ready: 'Start',
};

/** Picking a few keeps it personal; picking everything wouldn't say much. */
export const MAX_INTERESTS = 3;

/** What's on file before onboarding has begun. */
export const initialOnboardingData: OnboardingData = {
  adultConfirmedAt: null,
  ageBlockedAt: null,
  privacyConsent: null,
  safetyAcknowledgedAt: null,
  completedAt: null,
  interests: [],
  supportMode: null,
};

/**
 * True once everything the promise step records is on file, for a notice whose agreement still
 * counts: `validFrom` or any later one (CONSENT_STILL_VALID_FROM in domain/privacy/notice.ts).
 */
export function isPromiseKept(data: OnboardingData, validFrom: string): boolean {
  const agreed = data.privacyConsent?.version;
  return (
    data.adultConfirmedAt !== null &&
    agreed !== undefined &&
    noticeAtLeast(agreed, validFrom) &&
    data.safetyAcknowledgedAt !== null
  );
}

export function getAppStatus(
  data: OnboardingData,
  validFrom: string,
  signedIn: boolean,
): AppStatus {
  if (data.ageBlockedAt !== null) {
    return 'blocked';
  }
  if (!signedIn) {
    return 'signed-out';
  }
  return data.completedAt !== null && isPromiseKept(data, validFrom) ? 'ready' : 'onboarding';
}

/**
 * Where onboarding should open. Someone who finished before, but agreed only to a notice that no
 * longer counts, goes straight to the promise step to agree again; someone who agreed and then
 * closed the app picks up at the questions.
 */
export function resumeStep(data: OnboardingData, validFrom: string): OnboardingStep {
  return data.completedAt === null && isPromiseKept(data, validFrom) ? 'preferences' : 'promise';
}

/**
 * This phone's onboarding, joined with what the account remembers, when someone signs in. The
 * account's record is the source of truth: whatever it says about consent, finishing onboarding,
 * interests and support mode replaces the phone's copy, so a finished onboarding stays finished on
 * any phone. Only an account that has never saved anything (from before accounts remembered it)
 * leaves the phone's copy as it is. The age outcome is kept from either, and so is being under 18:
 * once the phone or the account says it, the app stays closed.
 */
export function withAccountSetup(
  local: OnboardingData,
  account: {
    adultConfirmedAt: string | null;
    ageBlockedAt: string | null;
    setup: AccountSetup | null;
  },
): OnboardingData {
  const adultConfirmedAt = local.adultConfirmedAt ?? account.adultConfirmedAt;
  const ageBlockedAt = local.ageBlockedAt ?? account.ageBlockedAt;
  const { setup } = account;
  if (!setup) {
    return { ...local, adultConfirmedAt, ageBlockedAt };
  }
  return {
    ...local,
    adultConfirmedAt,
    ageBlockedAt,
    privacyConsent: setup.privacyConsent,
    safetyAcknowledgedAt: setup.safetyAcknowledgedAt,
    completedAt: setup.completedAt,
    interests: setup.interests,
    supportMode: setup.supportMode,
  };
}

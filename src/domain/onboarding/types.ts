import type { Interest } from '@/domain/clarity/taxonomy';

/**
 * How someone would like the guide to help, picked during onboarding and changed any time in
 * Settings: just listen, help me understand, help me decide, or help me find the right words.
 * Each new Clarity Session takes a copy of it, and every turn of that session follows it, while
 * the safety rules always come first.
 */
export type SupportMode = 'listen' | 'understand' | 'decide' | 'wording';

export const SUPPORT_MODES: SupportMode[] = ['listen', 'understand', 'decide', 'wording'];

/** What a session uses when the person hasn't picked one, or what they picked isn't valid. */
export const DEFAULT_SUPPORT_MODE: SupportMode = 'understand';

/** The value as a support mode, or null if it isn't one. */
export function supportModeOf(value: unknown): SupportMode | null {
  return SUPPORT_MODES.includes(value as SupportMode) ? (value as SupportMode) : null;
}

/** What the app remembers about onboarding. Birth year is never stored, only the outcome. */
export type OnboardingData = {
  adultConfirmedAt: string | null;
  ageBlockedAt: string | null;
  privacyConsent: { version: string; acceptedAt: string } | null;
  safetyAcknowledgedAt: string | null;
  completedAt: string | null;
  /** What the person would like help with. Optional; it orders the starter prompts and picks the example card. */
  interests: Interest[];
  /** What helps most when something's bothering them. Optional; it words the guide's first question. */
  supportMode: SupportMode | null;
};

/**
 * What an account keeps about setting up the app, so logging back in, or using another phone,
 * doesn't mean starting over. Only choices and dates: never anything the person writes, and never
 * their birthday. The age outcome lives beside it, as `AuthUser.adultConfirmedAt`.
 */
export type AccountSetup = Pick<
  OnboardingData,
  'privacyConsent' | 'safetyAcknowledgedAt' | 'completedAt' | 'interests' | 'supportMode'
>;

/** Under 18 comes first, then signing in, then onboarding, then the app. */
export type AppStatus = 'signed-out' | 'onboarding' | 'blocked' | 'ready';

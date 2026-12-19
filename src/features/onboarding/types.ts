import type { Interest } from '@/features/reflect/taxonomy';

/** What the app remembers about onboarding. Birth year is never stored, only the outcome. */
export type OnboardingData = {
  adultConfirmedAt: string | null;
  ageBlockedAt: string | null;
  privacyConsent: { version: string; acceptedAt: string } | null;
  safetyAcknowledgedAt: string | null;
  completedAt: string | null;
  /** What the person would like help with. Optional; it orders the starter prompts and picks the example card. */
  interests: Interest[];
};

export type AppStatus = 'onboarding' | 'blocked' | 'ready';

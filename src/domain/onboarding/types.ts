import type { Interest } from '@/domain/clarity/taxonomy';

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

/** What someone usually does with a confusing moment. It words the last step, and is never saved. */
export type Habit = 'retype' | 'group-chat' | 'replay' | 'go-quiet';

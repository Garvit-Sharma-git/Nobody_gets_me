import type { VoiceStyle } from '@/domain/calls/types';

export type Preferences = {
  /** Offer a revisit reminder after saving a card. Nothing is ever scheduled unasked. */
  revisitReminders: boolean;
  /** The voice picked for the last call, offered first next time. */
  callVoice: VoiceStyle;
};

export const DEFAULT_PREFERENCES: Preferences = { revisitReminders: true, callVoice: 'warm' };

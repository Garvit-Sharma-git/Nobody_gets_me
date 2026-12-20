import type { VoiceStyle } from '@/domain/calls/types';

export type Preferences = {
  /** Offer a revisit reminder after saving a card. Nothing is ever scheduled unasked. */
  revisitReminders: boolean;
  /** The voice picked for the last call, offered first next time. */
  callVoice: VoiceStyle;
  /** Play the app's few soft sounds. The phone's silent switch always wins. */
  sounds: boolean;
};

export const DEFAULT_PREFERENCES: Preferences = {
  revisitReminders: true,
  callVoice: 'warm',
  sounds: true,
};

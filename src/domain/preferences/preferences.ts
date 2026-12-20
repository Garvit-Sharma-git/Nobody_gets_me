import type { CallVoice } from '@/domain/calls/types';

export type Preferences = {
  /** Offer a revisit reminder after saving a card. Nothing is ever scheduled unasked. */
  revisitReminders: boolean;
  /**
   * The voice calls are spoken in. Null until the person picks one before their first call;
   * after that a call starts straight away, and Settings can change it.
   */
  callVoice: CallVoice | null;
  /** Play the app's few soft sounds. The phone's silent switch always wins. */
  sounds: boolean;
};

export const DEFAULT_PREFERENCES: Preferences = {
  revisitReminders: true,
  callVoice: null,
  sounds: true,
};

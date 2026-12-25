import type { CallVoice } from '@/domain/calls/types';
import type { EveningTime } from '@/domain/reminders/evening';
import type { PauseAnimal } from '@/domain/wellbeing/pause-animals';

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
  /** The animal that breathes along on the one-minute pause. */
  pauseAnimal: PauseAnimal;
  /** When the evening call rings each day. Null, the default, means it's off. */
  eveningCall: EveningTime | null;
};

export const DEFAULT_PREFERENCES: Preferences = {
  revisitReminders: true,
  callVoice: null,
  sounds: true,
  pauseAnimal: 'cat',
  eveningCall: null,
};

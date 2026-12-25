import type { CallVoice } from '@/domain/calls/types';
import { parseVoice } from '@/domain/calls/voices';
import type { EveningTime } from '@/domain/reminders/evening';
import { PAUSE_ANIMALS, type PauseAnimal } from '@/domain/wellbeing/pause-animals';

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

/**
 * The settings that follow the account to every device. The evening call stays with each phone,
 * like the app lock: it's an alarm that phone rings, and each phone asks before it can.
 */
export type SyncedPreferences = Pick<
  Preferences,
  'revisitReminders' | 'callVoice' | 'sounds' | 'pauseAnimal'
>;

export const syncedPreferences = ({
  revisitReminders,
  callVoice,
  sounds,
  pauseAnimal,
}: Preferences): SyncedPreferences => ({ revisitReminders, callVoice, sounds, pauseAnimal });

export const samePreferences = (a: SyncedPreferences, b: SyncedPreferences) =>
  a.revisitReminders === b.revisitReminders &&
  a.sounds === b.sounds &&
  a.pauseAnimal === b.pauseAnimal &&
  a.callVoice?.gender === b.callVoice?.gender &&
  a.callVoice?.style === b.callVoice?.style;

/** The settings as an account keeps them, read defensively: anything out of shape is the default. */
export function syncedPreferencesOf(value: unknown): SyncedPreferences | null {
  if (!value || typeof value !== 'object') {
    return null;
  }
  const stored = value as Record<string, unknown>;
  const voice = stored.callVoice as { gender?: unknown; style?: unknown } | null | undefined;
  return {
    revisitReminders:
      typeof stored.revisitReminders === 'boolean'
        ? stored.revisitReminders
        : DEFAULT_PREFERENCES.revisitReminders,
    callVoice: parseVoice(
      typeof voice?.gender === 'string' ? voice.gender : undefined,
      typeof voice?.style === 'string' ? voice.style : undefined,
    ),
    sounds: typeof stored.sounds === 'boolean' ? stored.sounds : DEFAULT_PREFERENCES.sounds,
    pauseAnimal: PAUSE_ANIMALS.some((animal) => animal.id === stored.pauseAnimal)
      ? (stored.pauseAnimal as PauseAnimal)
      : DEFAULT_PREFERENCES.pauseAnimal,
  };
}

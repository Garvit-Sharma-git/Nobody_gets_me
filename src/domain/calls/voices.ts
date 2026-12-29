import type { CallVoice, VoiceGender, VoiceStyle } from '@/domain/calls/types';

/**
 * How each voice sounds, described by sound and backed by one of the phone's own voices. They're
 * never named, so the guide never becomes a character. Calm and warm stay only so calls from
 * before can still say which voice they were in.
 */
export const VOICE_STYLES: Record<VoiceStyle, { label: string; line: string }> = {
  calm: { label: 'Calm', line: 'Soft and unhurried' },
  warm: { label: 'Warm', line: 'Gentle and steady' },
  clear: { label: 'Clear', line: 'Light and easy to follow' },
};

/** The one style offered now (the owner's decision): a clear voice, female or male. */
export const OFFERED_STYLE: VoiceStyle = 'clear';

/** The voice a call is spoken in: always the clear one, in the gender picked. */
export const offeredVoice = (gender: VoiceGender): CallVoice => ({ gender, style: OFFERED_STYLE });

export const VOICE_GENDERS: Record<VoiceGender, { label: string }> = {
  female: { label: 'Female' },
  male: { label: 'Male' },
};

export const GENDER_ORDER = Object.keys(VOICE_GENDERS) as VoiceGender[];

/** Offered first when no voice has been picked yet. */
export const DEFAULT_VOICE: CallVoice = offeredVoice('female');

export const VOICE_SAMPLE = 'Take your time. When you’re ready, tell me what’s on your mind.';

/** "Warm female voice", or "Warm voice" for a call from before genders could be picked. */
export function voiceLabel(style: VoiceStyle, gender?: VoiceGender): string {
  const label = VOICE_STYLES[style].label;
  return gender ? `${label} ${VOICE_GENDERS[gender].label.toLowerCase()} voice` : `${label} voice`;
}

/**
 * Reads a voice back from a link's params or a saved setting, or null if either half is missing
 * or unknown. A voice picked before, calm or warm, becomes the clear voice of the same gender.
 */
export function parseVoice(gender?: string, style?: string): CallVoice | null {
  const g = GENDER_ORDER.find((item) => item === gender);
  const known = style !== undefined && style in VOICE_STYLES;
  return g && known ? offeredVoice(g) : null;
}

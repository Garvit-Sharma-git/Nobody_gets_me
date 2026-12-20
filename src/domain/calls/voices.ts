import type { CallVoice, VoiceGender, VoiceStyle } from '@/domain/calls/types';

/**
 * The voices a person can pick before a call. Each is described by how it sounds and backed by
 * one of the phone's own voices. They're never named, so the guide never becomes a character.
 */
export const VOICE_STYLES: Record<VoiceStyle, { label: string; line: string }> = {
  calm: { label: 'Calm', line: 'Soft and unhurried' },
  warm: { label: 'Warm', line: 'Gentle and steady' },
  clear: { label: 'Clear', line: 'Light and easy to follow' },
};

export const VOICE_ORDER = Object.keys(VOICE_STYLES) as VoiceStyle[];

export const VOICE_GENDERS: Record<VoiceGender, { label: string }> = {
  female: { label: 'Female' },
  male: { label: 'Male' },
};

export const GENDER_ORDER = Object.keys(VOICE_GENDERS) as VoiceGender[];

/** Offered first when no voice has been picked yet. */
export const DEFAULT_VOICE: CallVoice = { gender: 'female', style: 'warm' };

export const VOICE_SAMPLE = 'Take your time. When you’re ready, tell me what’s on your mind.';

/** "Warm female voice", or "Warm voice" for a call from before genders could be picked. */
export function voiceLabel(style: VoiceStyle, gender?: VoiceGender): string {
  const label = VOICE_STYLES[style].label;
  return gender ? `${label} ${VOICE_GENDERS[gender].label.toLowerCase()} voice` : `${label} voice`;
}

/** Reads a voice back from a link's params, or null if either half is missing or unknown. */
export function parseVoice(gender?: string, style?: string): CallVoice | null {
  const g = GENDER_ORDER.find((item) => item === gender);
  const s = VOICE_ORDER.find((item) => item === style);
  return g && s ? { gender: g, style: s } : null;
}

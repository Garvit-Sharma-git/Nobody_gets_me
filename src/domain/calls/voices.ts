import type { VoiceStyle } from '@/domain/calls/types';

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

export const VOICE_SAMPLE = 'Take your time. When you’re ready, tell me what’s on your mind.';

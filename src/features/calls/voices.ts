import { getLocales } from 'expo-localization';
import * as Speech from 'expo-speech';

import type { VoiceStyle } from '@/features/calls/types';

/**
 * The voices a person can pick before a call. Each is described by how it sounds and backed by
 * one of the phone's own voices. They're never named, so the guide never becomes a character.
 */
export const VOICE_STYLES: Record<
  VoiceStyle,
  { label: string; line: string; rate: number; pitch: number }
> = {
  calm: { label: 'Calm', line: 'Soft and unhurried', rate: 0.9, pitch: 0.96 },
  warm: { label: 'Warm', line: 'Gentle and steady', rate: 0.96, pitch: 1 },
  clear: { label: 'Clear', line: 'Light and easy to follow', rate: 1.02, pitch: 1.06 },
};

export const VOICE_ORDER = Object.keys(VOICE_STYLES) as VoiceStyle[];

export const VOICE_SAMPLE = 'Take your time. When you’re ready, tell me what’s on your mind.';

/** The language calls speak and listen in: the phone's English, or US English. */
export function callLanguage(): string {
  try {
    const tag = getLocales()[0]?.languageTag;
    return tag?.toLowerCase().startsWith('en') ? tag : 'en-US';
  } catch {
    return 'en-US';
  }
}

const tagOf = (voice: Speech.Voice) => voice.language.toLowerCase().replace('_', '-');

/**
 * Gives each style one of the phone's English voices: ones in the person's own English first,
 * better quality first, and different voices for each style where the phone has enough.
 */
export function voiceMap(
  available: Speech.Voice[],
  language: string,
): Record<VoiceStyle, string | undefined> {
  const wanted = language.toLowerCase();
  const score = (voice: Speech.Voice) =>
    (tagOf(voice) === wanted ? 0 : 2) + (voice.quality === Speech.VoiceQuality.Enhanced ? 0 : 1);
  const ranked = available
    .filter((voice) => tagOf(voice).startsWith('en'))
    .sort((a, b) => score(a) - score(b));
  return {
    calm: ranked[0]?.identifier,
    warm: (ranked[1] ?? ranked[0])?.identifier,
    clear: (ranked[2] ?? ranked[0])?.identifier,
  };
}

let cached: Record<VoiceStyle, string | undefined> | null = null;

async function voices(): Promise<Record<VoiceStyle, string | undefined>> {
  if (cached) {
    return cached;
  }
  try {
    const available = await Speech.getAvailableVoicesAsync();
    const map = voiceMap(available, callLanguage());
    // Browsers load their voices late, so an empty list is tried again next time.
    if (available.length > 0) {
      cached = map;
    }
    return map;
  } catch {
    return { calm: undefined, warm: undefined, clear: undefined };
  }
}

/**
 * Says a line in the chosen voice. `onDone` also runs if the phone can't speak, so a call never
 * gets stuck waiting for a voice.
 */
export async function speakAs(
  style: VoiceStyle,
  text: string,
  onDone?: () => void,
  volume = 1,
): Promise<void> {
  const { rate, pitch } = VOICE_STYLES[style];
  const voice = (await voices())[style];
  try {
    Speech.speak(text, {
      language: callLanguage(),
      voice,
      rate,
      pitch,
      volume,
      useApplicationAudioSession: true,
      onDone,
      onError: () => onDone?.(),
    });
  } catch {
    onDone?.();
  }
}

export function stopSpeaking(): void {
  try {
    void Speech.stop();
  } catch {
    // Nothing was speaking.
  }
}

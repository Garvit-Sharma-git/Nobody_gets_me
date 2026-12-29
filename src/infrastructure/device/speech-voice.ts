import * as Speech from 'expo-speech';
import { Platform } from 'react-native';

import type { SpeechVoice } from '@/application/ports/speech';
import type { CallVoice, VoiceGender, VoiceStyle } from '@/domain/calls/types';
import { callLanguage } from '@/infrastructure/device/locale';

/** How fast and how high each style speaks. */
const DELIVERY: Record<VoiceStyle, { rate: number; pitch: number }> = {
  calm: { rate: 0.9, pitch: 0.96 },
  warm: { rate: 0.96, pitch: 1 },
  clear: { rate: 1.02, pitch: 1.06 },
};

/**
 * When the phone has no voice of the wanted kind, a neutral one is moved lower or higher instead,
 * so female and male still sound different.
 */
const PITCH_SHIFT: Record<VoiceGender, number> = { female: 1.12, male: 0.8 };

/**
 * Phones don't say whether a voice is female or male, so it's read from the voice's name: the
 * names Apple, Microsoft and Google give their English voices, and Google's voice codes on
 * Android ("en-us-x-iom-local").
 */
const FEMALE_NAMES = new Set([
  'allison',
  'aria',
  'ava',
  'catherine',
  'clara',
  'emma',
  'fiona',
  'flo',
  'grandma',
  'hazel',
  'heera',
  'jenny',
  'joanna',
  'karen',
  'kate',
  'kathy',
  'libby',
  'linda',
  'martha',
  'michelle',
  'moira',
  'natasha',
  'neerja',
  'nicky',
  'nora',
  'samantha',
  'sandy',
  'serena',
  'shelley',
  'sonia',
  'susan',
  'tessa',
  'veena',
  'victoria',
  'zira',
  'zoe',
]);
const MALE_NAMES = new Set([
  'aaron',
  'alex',
  'arthur',
  'christopher',
  'daniel',
  'david',
  'eddy',
  'eric',
  'evan',
  'fred',
  'george',
  'gordon',
  'grandpa',
  'guy',
  'james',
  'lee',
  'liam',
  'mark',
  'nathan',
  'oliver',
  'prabhat',
  'ralph',
  'reed',
  'richard',
  'rishi',
  'rocko',
  'roger',
  'ryan',
  'steffan',
  'thomas',
  'tom',
  'william',
]);
const ANDROID_CODES: Record<string, VoiceGender> = {
  // en-US
  sfg: 'female',
  iob: 'female',
  tpc: 'female',
  tpf: 'female',
  iog: 'male',
  iol: 'male',
  iom: 'male',
  tpd: 'male',
  // en-GB
  gba: 'female',
  gbc: 'female',
  gbg: 'female',
  gbb: 'male',
  gbd: 'male',
  rjs: 'male',
  // en-AU
  afh: 'female',
  aua: 'female',
  auc: 'female',
  aub: 'male',
  aud: 'male',
};
/** Apple's novelty voices (bells, whispers, robots), never right for a call. */
const NOVELTY = new Set([
  'albert',
  'bad',
  'bahh',
  'bells',
  'boing',
  'bubbles',
  'cellos',
  'good',
  'jester',
  'junior',
  'organ',
  'superstar',
  'trinoids',
  'whisper',
  'wobble',
  'zarvox',
]);

const wordsOf = (voice: Speech.Voice) =>
  `${voice.name} ${voice.identifier}`
    .toLowerCase()
    .split(/[^a-z]+/)
    .filter(Boolean);

/** Female, male, or null when the name doesn't say. */
export function genderOf(voice: Speech.Voice): VoiceGender | null {
  const words = wordsOf(voice);
  if (words.includes('female')) {
    return 'female';
  }
  if (words.includes('male')) {
    return 'male';
  }
  for (const word of words) {
    if (FEMALE_NAMES.has(word)) {
      return 'female';
    }
    if (MALE_NAMES.has(word)) {
      return 'male';
    }
  }
  const code = /-x-([a-z]{3})-/.exec(voice.identifier.toLowerCase())?.[1];
  return (code && ANDROID_CODES[code]) || null;
}

const tagOf = (voice: Speech.Voice) => voice.language.toLowerCase().replace('_', '-');

/**
 * Whether a voice speaks on the device itself. Some of Chrome's and Android's send each line to
 * Google to be spoken, and the guide's lines can repeat what the person said.
 */
export const speaksHere = (voice: Speech.Voice) =>
  (voice as Speech.Voice & { localService?: boolean }).localService !== false &&
  !/network/i.test(voice.identifier);

type Pick = { identifier: string | undefined; matched: boolean };
export type VoiceMap = Record<VoiceGender, Record<VoiceStyle, Pick>>;

/**
 * Gives each voice one of the phone's English voices: ones in the person's own English first,
 * better quality first, and different voices for each style where the phone has enough. Where it
 * has no female or no male voice, a neutral one stands in, marked so its pitch is moved.
 */
export function voiceMap(available: Speech.Voice[], language: string): VoiceMap {
  const wanted = language.toLowerCase();
  const score = (voice: Speech.Voice) =>
    (tagOf(voice) === wanted ? 0 : 2) + (voice.quality === Speech.VoiceQuality.Enhanced ? 0 : 1);
  const ranked = available
    .filter(speaksHere)
    .filter((voice) => tagOf(voice).startsWith('en'))
    .filter((voice) => !wordsOf(voice).some((word) => NOVELTY.has(word)))
    .sort((a, b) => score(a) - score(b));

  const forGender = (gender: VoiceGender): Record<VoiceStyle, Pick> => {
    const own = ranked.filter((voice) => genderOf(voice) === gender);
    // Otherwise a voice that isn't clearly the other one, and failing that, any voice at all.
    const stand = ranked.filter((voice) => genderOf(voice) === null);
    const pool = own.length > 0 ? own : stand.length > 0 ? stand : ranked;
    const matched = own.length > 0;
    const at = (index: number): Pick => ({
      identifier: (pool[index] ?? pool[0])?.identifier,
      matched,
    });
    // Clear is the one offered now, so it gets the best voice; calm and warm only replay old calls.
    return { calm: at(1), warm: at(2), clear: at(0) };
  };

  return { female: forGender('female'), male: forGender('male') };
}

const EMPTY: Pick = { identifier: undefined, matched: false };
const EMPTY_MAP: VoiceMap = {
  female: { calm: EMPTY, warm: EMPTY, clear: EMPTY },
  male: { calm: EMPTY, warm: EMPTY, clear: EMPTY },
};

let cached: VoiceMap | null = null;

async function voices(): Promise<VoiceMap> {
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
    return EMPTY_MAP;
  }
}

/** Changes with every line and every stop, so a line still finding its voice stays unsaid. */
let latest = 0;

/**
 * Says a line in the chosen voice. `onDone` also runs if the phone can't speak, so a call never
 * gets stuck waiting for a voice.
 */
export async function speakAs(
  { gender, style }: CallVoice,
  text: string,
  onDone?: () => void,
  volume = 1,
): Promise<void> {
  const { rate, pitch } = DELIVERY[style];
  const mine = (latest += 1);
  const { identifier, matched } = (await voices())[gender][style];
  if (mine !== latest) {
    return;
  }
  // Left to choose, a browser may pick a voice that isn't on the device. The line stays on screen.
  if (!identifier && Platform.OS === 'web') {
    onDone?.();
    return;
  }
  try {
    Speech.speak(text, {
      language: callLanguage(),
      voice: identifier,
      rate,
      pitch: matched ? pitch : pitch * PITCH_SHIFT[gender],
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
  latest += 1;
  try {
    Speech.stop().catch(() => {});
  } catch {
    // Nothing was speaking.
  }
}

export const speechVoice: SpeechVoice = { speakAs, stopSpeaking };

import { type AudioPlayer, createAudioPlayer } from 'expo-audio';
import { File, Paths } from 'expo-file-system';

import type { SpeechVoice } from '@/application/ports/speech';
import type { CallVoice } from '@/domain/calls/types';
import { callWorker } from '@/infrastructure/ai/remote-engine';
import { callLanguage } from '@/infrastructure/device/locale';

/** Changes with every line and every stop, so a line still on its way stays unsaid. */
let latest = 0;
let playing: { player: AudioPlayer; file: File; finish: () => void } | null = null;

const removeQuietly = (file: File) => {
  try {
    if (file.exists) {
      file.delete();
    }
  } catch {
    // The cache is cleared by the phone in time.
  }
};

/** Stops the line that's playing, deletes its sound, and lets the call carry on. */
function stopPlaying() {
  const current = playing;
  playing = null;
  if (!current) {
    return;
  }
  try {
    current.player.pause();
    current.player.remove();
  } catch {
    // Already gone.
  }
  removeQuietly(current.file);
}

/** The line as MP3, from Cartesia through the AI Worker. */
async function fetchLine({ gender, style }: CallVoice, text: string): Promise<ArrayBuffer> {
  const response = await callWorker('/speak', {
    text,
    voice: { gender, style },
    language: callLanguage().slice(0, 2).toLowerCase(),
  });
  if (!response.ok) {
    throw new Error('voice unavailable');
  }
  return response.arrayBuffer();
}

/**
 * Says a line in the chosen Cartesia voice. Its sound is kept in the app's cache only while it
 * plays. If Cartesia can't be reached, `onFail` runs: the call says so, and no other voice
 * stands in.
 */
export async function speakAs(
  voice: CallVoice,
  text: string,
  onDone?: () => void,
  volume = 1,
  onFail?: () => void,
): Promise<void> {
  stopPlaying();
  const mine = (latest += 1);
  const failed = () => (onFail ?? onDone)?.();
  let sound: ArrayBuffer;
  try {
    sound = await fetchLine(voice, text);
  } catch {
    if (mine === latest) {
      failed();
    }
    return;
  }
  if (mine !== latest) {
    return;
  }
  const file = new File(Paths.cache, `line-${Date.now().toString(36)}-${mine}.mp3`);
  try {
    await file.write(sound);
  } catch {
    removeQuietly(file);
    if (mine === latest) {
      failed();
    }
    return;
  }
  if (mine !== latest) {
    removeQuietly(file);
    return;
  }
  let finished = false;
  const finish = () => {
    if (finished) {
      return;
    }
    finished = true;
    if (playing?.file === file) {
      stopPlaying();
    } else {
      removeQuietly(file);
    }
    onDone?.();
  };
  try {
    const player = createAudioPlayer(file.uri);
    player.volume = volume;
    playing = { player, file, finish };
    player.addListener('playbackStatusUpdate', (status) => {
      if (status.didJustFinish) {
        finish();
      }
    });
    player.play();
  } catch {
    if (playing?.file === file) {
      stopPlaying();
    } else {
      removeQuietly(file);
    }
    finished = true;
    failed();
  }
}

export function stopSpeaking(): void {
  latest += 1;
  stopPlaying();
}

export const cartesiaVoice: SpeechVoice = { speakAs, stopSpeaking };

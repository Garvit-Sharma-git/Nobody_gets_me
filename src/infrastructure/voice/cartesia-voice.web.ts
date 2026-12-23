import type { SpeechVoice } from '@/application/ports/speech';
import type { CallVoice } from '@/domain/calls/types';
import { callWorker } from '@/infrastructure/ai/remote-engine';
import { speechVoice as browserVoice } from '@/infrastructure/device/speech-voice';
import { callLanguage } from '@/infrastructure/device/locale';

/**
 * The call's voice in a browser, by Cartesia through the AI Worker. Each line comes back as MP3
 * and plays from memory: nothing is saved. If Cartesia can't be reached, or the browser won't
 * play sound yet, the browser's own voice says the line instead, so a call never goes quiet.
 */

/**
 * A twentieth of a second of silence as a WAV, played on the first tap so the browser lets this
 * page play sound later. Built here, since every browser plays WAV.
 */
function silence(): string {
  const samples = 400;
  const bytes = new Uint8Array(44 + samples);
  const view = new DataView(bytes.buffer);
  const text = (at: number, value: string) =>
    [...value].forEach((char, index) => view.setUint8(at + index, char.charCodeAt(0)));
  text(0, 'RIFF');
  view.setUint32(4, 36 + samples, true);
  text(8, 'WAVE');
  text(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, 1, true); // mono
  view.setUint32(24, 8000, true);
  view.setUint32(28, 8000, true);
  view.setUint16(32, 1, true);
  view.setUint16(34, 8, true);
  text(36, 'data');
  view.setUint32(40, samples, true);
  bytes.fill(128, 44); // silence, for 8-bit sound
  let binary = '';
  bytes.forEach((byte) => (binary += String.fromCharCode(byte)));
  return `data:audio/wav;base64,${btoa(binary)}`;
}

/** Changes with every line and every stop, so a line still on its way stays unsaid. */
let latest = 0;
let element: HTMLAudioElement | null = null;
let playing: { url: string; finish: () => void } | null = null;

/** One audio element for every line: once a tap has let it play, later lines can too. */
function audio(): HTMLAudioElement | null {
  if (typeof window === 'undefined' || typeof Audio === 'undefined') {
    return null;
  }
  if (!element) {
    element = new Audio();
    element.preload = 'auto';
  }
  return element;
}

/** On the first tap or key on the page, plays silence, so the guide's first line isn't blocked. */
function unlockOnFirstTouch() {
  if (typeof document === 'undefined') {
    return;
  }
  const unlock = () => {
    document.removeEventListener('pointerdown', unlock, true);
    document.removeEventListener('keydown', unlock, true);
    const player = audio();
    if (player && !playing) {
      player.src = silence();
      player.play().catch(() => {});
    }
  };
  document.addEventListener('pointerdown', unlock, { capture: true, passive: true });
  document.addEventListener('keydown', unlock, { capture: true, passive: true });
}
unlockOnFirstTouch();

/** Stops the line that's playing and lets its sound go. */
function stopPlaying() {
  const current = playing;
  playing = null;
  if (!current) {
    return;
  }
  const player = audio();
  if (player) {
    player.onended = null;
    player.onerror = null;
    player.pause();
    player.removeAttribute('src');
    player.load();
  }
  URL.revokeObjectURL(current.url);
}

/** The line as MP3, from Cartesia through the AI Worker. */
async function fetchLine({ gender, style }: CallVoice, text: string): Promise<Blob> {
  const response = await callWorker('/speak', {
    text,
    voice: { gender, style },
    language: callLanguage().slice(0, 2).toLowerCase(),
  });
  if (!response.ok) {
    throw new Error('voice unavailable');
  }
  return response.blob();
}

export async function speakAs(
  voice: CallVoice,
  text: string,
  onDone?: () => void,
  volume = 1,
): Promise<void> {
  stopPlaying();
  const mine = (latest += 1);
  const player = audio();
  const fallBack = () => browserVoice.speakAs(voice, text, onDone, volume);
  if (!player) {
    await fallBack();
    return;
  }
  let sound: Blob;
  try {
    sound = await fetchLine(voice, text);
  } catch {
    if (mine === latest) {
      await fallBack();
    }
    return;
  }
  if (mine !== latest) {
    return;
  }
  const url = URL.createObjectURL(sound);
  let finished = false;
  const finish = () => {
    if (finished) {
      return;
    }
    finished = true;
    if (playing?.url === url) {
      stopPlaying();
    } else {
      URL.revokeObjectURL(url);
    }
    onDone?.();
  };
  playing = { url, finish };
  player.volume = Math.max(0, Math.min(1, volume));
  player.onended = finish;
  player.onerror = finish;
  player.src = url;
  try {
    await player.play();
  } catch {
    // The browser won't play sound yet: say it in the browser's own voice instead.
    if (playing?.url === url) {
      playing = null;
      URL.revokeObjectURL(url);
      finished = true;
      if (mine === latest) {
        await fallBack();
      }
    }
  }
}

export function stopSpeaking(): void {
  latest += 1;
  stopPlaying();
  browserVoice.stopSpeaking();
}

export const cartesiaVoice: SpeechVoice = { speakAs, stopSpeaking };

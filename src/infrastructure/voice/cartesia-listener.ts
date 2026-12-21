import {
  AudioModule,
  getRecordingPermissionsAsync,
  requestRecordingPermissionsAsync,
  setAudioModeAsync,
  type AudioStream,
  type AudioStreamBuffer,
} from 'expo-audio';

import type { Hearing, ListenHandlers, SpeechListener } from '@/application/ports/speech';
import { env } from '@/infrastructure/backend/env';
import { requireFirebase } from '@/infrastructure/backend/firebase';
import { callLanguage } from '@/infrastructure/device/locale';

/** The sound the phone sends: 16-bit mono at 16 kHz, plenty for speech. */
const SAMPLE_RATE = 16_000;
/** How long to wait for the last words after the person's turn ends. */
const LAST_WORDS_MS = 1500;

type StreamClass = new (options: {
  sampleRate: number;
  channels: number;
  encoding: string;
}) => AudioStream;

/** The phone's live microphone stream, or null in a build or Expo Go without it. */
function streamClass(): StreamClass | null {
  try {
    const found = (AudioModule as unknown as { AudioStream?: StreamClass }).AudioStream;
    return typeof found === 'function' ? found : null;
  } catch {
    return null;
  }
}

type PhoneWebSocket = new (
  url: string,
  protocols: null,
  options: { headers: Record<string, string> },
) => WebSocket;

/** What Cartesia sends back, read without trusting its shape. */
export type Heard =
  | { kind: 'words'; text: string; final: boolean }
  | { kind: 'done' }
  | { kind: 'error' }
  | { kind: 'other' };

export function readMessage(data: unknown): Heard {
  if (typeof data !== 'string') {
    return { kind: 'other' };
  }
  let message: { type?: unknown; text?: unknown; is_final?: unknown };
  try {
    message = JSON.parse(data);
  } catch {
    return { kind: 'other' };
  }
  if (message.type === 'transcript' && typeof message.text === 'string') {
    return { kind: 'words', text: message.text, final: message.is_final === true };
  }
  if (message.type === 'done') {
    return { kind: 'done' };
  }
  return message.type === 'error' ? { kind: 'error' } : { kind: 'other' };
}

/**
 * Keeps the words as they arrive: the final pieces joined just as Cartesia sends them, and the
 * piece still being heard after them.
 */
export function transcriptOf() {
  let committed = '';
  let interim = '';
  return {
    add(text: string, final: boolean) {
      if (final) {
        committed += text;
        interim = '';
      } else {
        interim = text;
      }
    },
    get text() {
      return `${committed}${interim}`.replace(/\s+/g, ' ').trim();
    },
  };
}

/** Whether calls and voice typing can listen through Cartesia on this phone right now. */
export function canListenHere(): boolean {
  if (!env.aiUrl || !streamClass()) {
    return false;
  }
  try {
    return requireFirebase().auth.currentUser !== null;
  } catch {
    return false;
  }
}

export async function canListen(): Promise<boolean> {
  return canListenHere();
}

export async function allowListening(): Promise<boolean> {
  try {
    const current = await getRecordingPermissionsAsync();
    return current.granted || (await requestRecordingPermissionsAsync()).granted;
  } catch {
    return false;
  }
}

/**
 * Sends the call's sound to the loudspeaker or the earpiece, with the microphone on. Both
 * platforms can switch, so this always returns true.
 */
export function routeAudio(loud: boolean): boolean {
  setAudioModeAsync({
    allowsRecording: true,
    playsInSilentMode: true,
    shouldRouteThroughEarpiece: !loud,
    interruptionMode: 'doNotMix',
  }).catch(() => {});
  return true;
}

/** Gives the phone's audio back once a call or voice typing is over. */
export function releaseAudio(): void {
  setAudioModeAsync({
    allowsRecording: false,
    shouldRouteThroughEarpiece: false,
    interruptionMode: 'mixWithOthers',
  }).catch(() => {});
}

/**
 * Listens until stopped. The microphone's sound streams through the AI Worker to Cartesia, which
 * sends the words back as the person speaks. Nothing is recorded or kept, on the phone or on
 * the way.
 */
export async function listen(handlers: ListenHandlers): Promise<Hearing | null> {
  const Stream = streamClass();
  const user = (() => {
    try {
      return requireFirebase().auth.currentUser;
    } catch {
      return null;
    }
  })();
  if (!Stream || !user || !env.aiUrl) {
    return null;
  }
  let token: string;
  try {
    token = await user.getIdToken();
  } catch {
    return null;
  }

  const words = transcriptOf();
  const startedAt = Date.now();
  let ended = false;
  let socket: WebSocket | null = null;
  let lastWords: ReturnType<typeof setTimeout> | null = null;
  // Sound captured before the WebSocket opens is sent as soon as it does.
  const waiting: ArrayBuffer[] = [];

  let stream: AudioStream;
  try {
    stream = new Stream({ sampleRate: SAMPLE_RATE, channels: 1, encoding: 'int16' });
  } catch {
    return null;
  }
  const send = (buffer: AudioStreamBuffer) => {
    if (ended) {
      return;
    }
    if (socket?.readyState === WebSocket.OPEN) {
      socket.send(buffer.data);
    } else {
      waiting.push(buffer.data);
    }
  };
  const subscription = stream.addListener('audioStreamBuffer', send);

  const stopMic = () => {
    subscription.remove();
    try {
      stream.stop();
      stream.release();
    } catch {
      // Already stopped.
    }
  };
  const closeSocket = () => {
    if (lastWords) {
      clearTimeout(lastWords);
      lastWords = null;
    }
    const current = socket;
    socket = null;
    if (current) {
      current.onmessage = null;
      current.onclose = null;
      current.onerror = null;
      try {
        current.close();
      } catch {
        // Already closed.
      }
    }
  };
  const finish = () => {
    if (ended) {
      return;
    }
    ended = true;
    stopMic();
    closeSocket();
    waiting.length = 0;
    handlers.onEnd(words.text, Date.now() - startedAt < 1000);
  };
  const fail = () => {
    if (!ended) {
      handlers.onError('network');
      finish();
    }
  };

  try {
    await stream.start();
  } catch {
    ended = true;
    stopMic();
    return null;
  }
  const rate = stream.sampleRate || SAMPLE_RATE;
  const address = new URL(`${env.aiUrl.replace(/^http/, 'ws')}/listen`);
  address.searchParams.set('sample_rate', String(rate));
  address.searchParams.set('language', callLanguage().slice(0, 2).toLowerCase());
  try {
    // React Native's WebSocket takes headers, so the token never goes in the address.
    socket = new (WebSocket as unknown as PhoneWebSocket)(address.toString(), null, {
      headers: { authorization: `Bearer ${token}` },
    });
  } catch {
    ended = true;
    stopMic();
    return null;
  }
  socket.binaryType = 'arraybuffer';
  socket.onopen = () => {
    if (ended || !socket) {
      return;
    }
    waiting.splice(0).forEach((data) => socket?.send(data));
  };
  socket.onmessage = (event) => {
    const heard = readMessage(event.data);
    if (heard.kind === 'words') {
      words.add(heard.text, heard.final);
      if (words.text) {
        handlers.onText(words.text);
      }
    } else if (heard.kind === 'done') {
      finish();
    } else if (heard.kind === 'error') {
      fail();
    }
  };
  socket.onerror = fail;
  socket.onclose = finish;

  return {
    stop: () => {
      if (ended) {
        return;
      }
      stopMic();
      if (socket?.readyState === WebSocket.OPEN) {
        // Cartesia sends what's left of the words, then "done".
        socket.send('close');
        lastWords = setTimeout(finish, LAST_WORDS_MS);
      } else {
        finish();
      }
    },
    abort: () => {
      ended = true;
      stopMic();
      closeSocket();
      waiting.length = 0;
    },
  };
}

export const cartesiaListener: SpeechListener = {
  canListen,
  allowListening,
  listen,
  routeAudio,
  releaseAudio,
};

/**
 * Cartesia where this phone can stream its microphone and the person is signed in, and the
 * phone's own recognizer otherwise, chosen afresh each time.
 */
export function cartesiaOr(phone: SpeechListener): SpeechListener {
  const pick = () => (canListenHere() ? cartesiaListener : phone);
  return {
    canListen: () => pick().canListen(),
    allowListening: () => pick().allowListening(),
    listen: (handlers) => pick().listen(handlers),
    routeAudio: (loud) => pick().routeAudio(loud),
    releaseAudio: () => pick().releaseAudio(),
  };
}

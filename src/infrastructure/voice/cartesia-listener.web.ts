import type { Hearing, ListenHandlers, SpeechListener } from '@/application/ports/speech';
import { env } from '@/infrastructure/backend/env';
import { requireFirebase } from '@/infrastructure/backend/firebase';
import { callLanguage } from '@/infrastructure/device/locale';
import { readMessage, transcriptOf } from '@/infrastructure/voice/cartesia-words';
import { listenTicket } from '@/infrastructure/voice/listen-ticket';

export { readMessage, transcriptOf, type Heard } from '@/infrastructure/voice/cartesia-words';

/**
 * Calls and voice typing in a browser, listening through Cartesia. The microphone's sound is
 * turned into 16-bit mono at 16 kHz on the page and streams through the AI Worker to Cartesia,
 * which sends the words back as the person speaks. Nothing is recorded or kept.
 */

/** The sound sent: 16-bit mono at 16 kHz, plenty for speech. */
const SAMPLE_RATE = 16_000;
/** How long to wait for the last words after the person's turn ends. */
const LAST_WORDS_MS = 1500;
/** Matches the Worker's `LISTEN_PROTOCOL`; the ticket goes as a second protocol. */
const LISTEN_PROTOCOL = 'nobody-gets-me';

/**
 * Runs beside the page's audio: takes the microphone's sound at whatever rate the browser uses,
 * brings it to 16 kHz, and hands it over as 16-bit numbers about every tenth of a second.
 */
const WORKLET = `
class Down extends AudioWorkletProcessor {
  constructor(options) {
    super();
    this.step = sampleRate / options.processorOptions.rate;
    this.at = 0;
    this.out = new Int16Array(options.processorOptions.rate / 10);
    this.filled = 0;
  }
  process(inputs) {
    const input = inputs[0] && inputs[0][0];
    if (!input) return true;
    while (this.at < input.length) {
      const index = Math.floor(this.at);
      const next = Math.min(index + 1, input.length - 1);
      const sample = input[index] + (input[next] - input[index]) * (this.at - index);
      const clamped = Math.max(-1, Math.min(1, sample));
      this.out[this.filled++] = clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff;
      if (this.filled === this.out.length) {
        this.port.postMessage(this.out.buffer.slice(0));
        this.filled = 0;
      }
      this.at += this.step;
    }
    this.at -= input.length;
    return true;
  }
}
registerProcessor('down-to-speech', Down);
`;

/**
 * One audio processor for the page. Safari only lets a page start audio right after a tap, so a
 * processor made fresh for a call's second turn would stay paused and hear nothing. This one is
 * woken by every tap and kept between turns; the microphone itself is on only during the
 * person's turn, and releasing the audio pauses the processor.
 */
let sharedContext: AudioContext | null = null;
let processor: Promise<AudioWorkletNode | null> | null = null;
/** Where the processor's sound goes: the turn that's listening, or nowhere. */
let onChunk: ((data: ArrayBuffer) => void) | null = null;

function audioContext(): AudioContext | null {
  if (typeof window === 'undefined' || typeof window.AudioContext !== 'function') {
    return null;
  }
  if (!sharedContext || sharedContext.state === 'closed') {
    sharedContext = new AudioContext();
    processor = null;
  }
  return sharedContext;
}

function speechProcessor(): Promise<AudioWorkletNode | null> {
  const context = audioContext();
  if (!context) {
    return Promise.resolve(null);
  }
  if (!processor) {
    processor = (async () => {
      const url = URL.createObjectURL(new Blob([WORKLET], { type: 'application/javascript' }));
      try {
        await context.audioWorklet.addModule(url);
      } finally {
        URL.revokeObjectURL(url);
      }
      const node = new AudioWorkletNode(context, 'down-to-speech', {
        numberOfInputs: 1,
        numberOfOutputs: 0,
        processorOptions: { rate: SAMPLE_RATE },
      });
      node.port.onmessage = (event: MessageEvent<ArrayBuffer>) => onChunk?.(event.data);
      return node;
    })().catch(() => {
      processor = null;
      return null;
    });
  }
  return processor;
}

/** Wakes the processor, waiting a moment at most: without a tap, Safari may not let it. */
async function wake(context: AudioContext): Promise<void> {
  if (context.state === 'running') {
    return;
  }
  await Promise.race([
    context.resume().catch(() => {}),
    new Promise((resolve) => setTimeout(resolve, 800)),
  ]);
}

/** Every tap or key wakes the processor, so the next turn can be heard. */
function wakeOnTouch() {
  if (typeof document === 'undefined') {
    return;
  }
  const touched = () => {
    const context = audioContext();
    if (context && context.state !== 'running') {
      context.resume().catch(() => {});
    }
  };
  document.addEventListener('pointerdown', touched, { capture: true, passive: true });
  document.addEventListener('keydown', touched, { capture: true, passive: true });
}
wakeOnTouch();

const hasBrowserAudio = () =>
  typeof window !== 'undefined' &&
  typeof navigator !== 'undefined' &&
  typeof navigator.mediaDevices?.getUserMedia === 'function' &&
  typeof window.AudioContext === 'function' &&
  typeof window.AudioWorkletNode === 'function' &&
  typeof window.WebSocket === 'function';

const currentUser = () => {
  try {
    return requireFirebase().auth.currentUser;
  } catch {
    return null;
  }
};

/** Whether calls and voice typing can listen through Cartesia in this browser right now. */
export function canListenHere(): boolean {
  return Boolean(env.aiUrl) && hasBrowserAudio() && currentUser() !== null;
}

export async function canListen(): Promise<boolean> {
  return canListenHere();
}

/** Asks once for the microphone. The test stream is closed straight away. */
export async function allowListening(): Promise<boolean> {
  if (!hasBrowserAudio()) {
    return false;
  }
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    stream.getTracks().forEach((track) => track.stop());
    return true;
  } catch {
    return false;
  }
}

/** A browser can't move sound to an earpiece, so the call makes the voice quieter instead. */
export function routeAudio(): boolean {
  return false;
}

/** The call or voice typing is over: nothing listens, and the processor rests until a tap. */
export function releaseAudio(): void {
  onChunk = null;
  if (sharedContext && sharedContext.state === 'running') {
    sharedContext.suspend().catch(() => {});
  }
}

export async function listen(handlers: ListenHandlers): Promise<Hearing | null> {
  const user = currentUser();
  if (!hasBrowserAudio() || !user || !env.aiUrl) {
    return null;
  }
  let microphone: MediaStream;
  try {
    microphone = await navigator.mediaDevices.getUserMedia({
      audio: {
        channelCount: 1,
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: true,
      },
    });
  } catch {
    return null;
  }

  const words = transcriptOf();
  const startedAt = Date.now();
  let ended = false;
  let socket: WebSocket | null = null;
  let lastWords: ReturnType<typeof setTimeout> | null = null;
  // The person's turn ended before the WebSocket opened: what they said is sent once it does.
  let stopping = false;
  // Sound captured before the WebSocket opens is sent as soon as it does.
  const waiting: ArrayBuffer[] = [];
  let source: MediaStreamAudioSourceNode | null = null;
  // This turn's own route for the sound, so a later turn's is never cut off by this one.
  const mine = (data: ArrayBuffer) => {
    if (ended) {
      return;
    }
    if (socket?.readyState === WebSocket.OPEN) {
      socket.send(data);
    } else {
      waiting.push(data);
    }
  };

  const stopMic = () => {
    microphone.getTracks().forEach((track) => track.stop());
    if (onChunk === mine) {
      onChunk = null;
    }
    if (source) {
      source.disconnect();
      source = null;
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
    const node = await speechProcessor();
    const context = audioContext();
    if (!node || !context) {
      throw new Error('no audio');
    }
    await wake(context);
    source = context.createMediaStreamSource(microphone);
    source.connect(node);
    onChunk = mine;
  } catch {
    ended = true;
    stopMic();
    return null;
  }

  const address = new URL(`${env.aiUrl.replace(/^http/, 'ws')}/listen`);
  address.searchParams.set('sample_rate', String(SAMPLE_RATE));
  address.searchParams.set('language', callLanguage().slice(0, 2).toLowerCase());
  const connect = async () => {
    const ticket = await listenTicket();
    if (ended) {
      return;
    }
    if (!ticket) {
      fail();
      return;
    }
    try {
      // A browser can't add headers to a WebSocket, so the ticket travels as a protocol, never in
      // the address.
      socket = new WebSocket(address.toString(), [LISTEN_PROTOCOL, `ticket.${ticket}`]);
    } catch {
      fail();
      return;
    }
    socket.binaryType = 'arraybuffer';
    socket.onopen = () => {
      if (ended || !socket) {
        return;
      }
      waiting.splice(0).forEach((data) => socket?.send(data));
      if (stopping) {
        socket.send('close');
      }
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
  };
  void connect();

  return {
    stop: () => {
      if (ended || stopping) {
        return;
      }
      stopMic();
      stopping = true;
      if (socket?.readyState === WebSocket.OPEN) {
        // Cartesia sends what's left of the words, then "done".
        socket.send('close');
      }
      lastWords = setTimeout(finish, LAST_WORDS_MS);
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
 * Cartesia where this browser can stream its microphone and the person is signed in, and the
 * browser's own recognizer otherwise, chosen afresh each time.
 */
export function cartesiaOr(browser: SpeechListener): SpeechListener {
  const pick = () => (canListenHere() ? cartesiaListener : browser);
  return {
    canListen: () => pick().canListen(),
    allowListening: () => pick().allowListening(),
    listen: (handlers) => pick().listen(handlers),
    routeAudio: (loud) => pick().routeAudio(loud),
    releaseAudio: () => pick().releaseAudio(),
  };
}

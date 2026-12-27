/**
 * The voice on a call and in voice typing, by Cartesia: `POST /speak` says one of the guide's
 * lines, and `GET /listen` is a WebSocket that turns the person's speech into text as they
 * talk. The Cartesia key stays here. Audio passes straight through and is never kept, and
 * nothing anyone says or reads is logged.
 */
import { z } from 'zod';

import { LISTEN_PROTOCOL, offersListenProtocol } from './tokens.js';
import { ApiError, invalidRequest } from './errors.js';
import { maskSensitive } from './shared/mask.js';

const CARTESIA = 'https://api.cartesia.ai';
/** The API version these requests are written for. */
export const CARTESIA_VERSION = '2026-08-14';

export type VoiceEnv = {
  /** "on" lets voice reach Cartesia. Anything else, or nothing, keeps it off. */
  CLOUD_VOICE?: string;
  CARTESIA_API_KEY?: string;
  /** Text to speech, such as `sonic-3.6`. */
  CARTESIA_TTS_MODEL?: string;
  /** Speech to text, such as `ink-whisper`. */
  CARTESIA_STT_MODEL?: string;
  /** JSON: `{ "female": { "calm": "<voice id>", ... }, "male": { ... } }`. */
  CARTESIA_VOICES?: string;
};

export const DEFAULT_TTS_MODEL = 'sonic-3.6';
export const DEFAULT_STT_MODEL = 'ink-whisper';

const GENDERS = ['female', 'male'] as const;
const STYLES = ['calm', 'warm', 'clear'] as const;
type Gender = (typeof GENDERS)[number];
type Style = (typeof STYLES)[number];

/** How fast each style speaks, as the phone's own voices do (src/infrastructure/device/speech-voice.ts). */
const SPEED: Record<Style, number> = { calm: 0.9, warm: 0.97, clear: 1.03 };

/** The longest line the guide says, with room to spare. */
export const MAX_LINE = 1200;

export const speakSchema = z.object({
  text: z.string().trim().min(1).max(MAX_LINE),
  voice: z.object({ gender: z.enum(GENDERS), style: z.enum(STYLES) }),
  language: z
    .string()
    .regex(/^[a-z]{2}$/)
    .optional(),
});
export type SpeakRequest = z.infer<typeof speakSchema>;

const voicesSchema = z.object({
  female: z.object({ calm: z.string(), warm: z.string(), clear: z.string() }),
  male: z.object({ calm: z.string(), warm: z.string(), clear: z.string() }),
});

export const voiceUnavailable = () =>
  new ApiError(502, 'voice_unavailable', 'Couldn’t reach the voice right now.');
export const voiceNotConfigured = () =>
  new ApiError(503, 'voice_not_configured', 'Set the CARTESIA_API_KEY secret.');

export const voiceOff = () => new ApiError(503, 'voice_off', 'Voice is switched off for now.');

/** Stops anything meant for Cartesia before it's read, unless voice has been switched on. */
export function requireVoiceOn(env: VoiceEnv): void {
  if (env.CLOUD_VOICE !== 'on') {
    throw voiceOff();
  }
}

function keyOf(env: VoiceEnv): string {
  if (!env.CARTESIA_API_KEY) {
    throw voiceNotConfigured();
  }
  return env.CARTESIA_API_KEY;
}

/** The Cartesia voice behind each choice in the voice sheet. Never named in the app. */
export function voiceId(env: VoiceEnv, gender: Gender, style: Style): string {
  let parsed: z.infer<typeof voicesSchema>;
  try {
    parsed = voicesSchema.parse(JSON.parse(env.CARTESIA_VOICES ?? ''));
  } catch {
    throw voiceNotConfigured();
  }
  return parsed[gender][style];
}

/** A line without personal details, in words that can be said aloud. */
const speakable = (text: string) =>
  maskSensitive(text)
    .replace(/\[Person \d+\]/g, 'someone')
    .replace(/\[(email|link|handle|number|address)\]/g, 'the $1');

/** The body Cartesia's `POST /tts/bytes` takes for one line. */
export function ttsBody(env: VoiceEnv, { text, voice, language }: SpeakRequest) {
  return {
    model_id: env.CARTESIA_TTS_MODEL || DEFAULT_TTS_MODEL,
    // The guide sometimes repeats the person's words, so names, emails and numbers come out here too.
    transcript: speakable(text),
    voice: { id: voiceId(env, voice.gender, voice.style) },
    output_format: { container: 'mp3', sample_rate: 44100, bit_rate: 128000 },
    language: language ?? 'en',
    generation_config: { speed: SPEED[voice.style] },
  };
}

/** One line, spoken. The MP3 streams straight back to the phone. */
export async function speak(env: VoiceEnv, request: SpeakRequest): Promise<Response> {
  const key = keyOf(env);
  const body = ttsBody(env, request);
  let upstream: Response;
  try {
    upstream = await fetch(`${CARTESIA}/tts/bytes`, {
      method: 'POST',
      headers: {
        authorization: `Bearer ${key}`,
        'cartesia-version': CARTESIA_VERSION,
        'content-type': 'application/json',
      },
      body: JSON.stringify(body),
    });
  } catch {
    throw voiceUnavailable();
  }
  if (!upstream.ok || !upstream.body) {
    // The status only: Cartesia's message could quote the line.
    console.warn(JSON.stringify({ what: 'speak: cartesia refused', status: upstream.status }));
    throw voiceUnavailable();
  }
  return new Response(upstream.body, {
    status: 200,
    headers: { 'content-type': 'audio/mpeg', 'cache-control': 'no-store' },
  });
}

/** The address of Cartesia's streaming speech to text, for the sound the phone will send. */
export function sttUrl(env: VoiceEnv, params: URLSearchParams): URL {
  const rate = Number(params.get('sample_rate'));
  if (!Number.isInteger(rate) || rate < 8000 || rate > 48000) {
    throw invalidRequest();
  }
  const language = params.get('language') ?? 'en';
  if (!/^[a-z]{2}$/.test(language)) {
    throw invalidRequest();
  }
  const url = new URL(`${CARTESIA.replace(/^https/, 'wss')}/stt/websocket`);
  const model = env.CARTESIA_STT_MODEL || DEFAULT_STT_MODEL;
  url.searchParams.set('model', model);
  url.searchParams.set('encoding', 'pcm_s16le');
  url.searchParams.set('sample_rate', String(rate));
  url.searchParams.set('cartesia_version', CARTESIA_VERSION);
  if (model === 'ink-whisper') {
    url.searchParams.set('language', language);
    // Short pauses close a stretch of speech, so the words appear as the person talks. The app
    // decides when their turn is over.
    url.searchParams.set('max_silence_duration_secs', '0.6');
  }
  return url;
}

/**
 * Hands the phone's WebSocket straight to Cartesia's, with the key added here. The Worker
 * doesn't touch the sound or the words on the way, so it uses almost no computing time.
 */
export async function listen(env: VoiceEnv, request: Request): Promise<Response> {
  if (request.headers.get('upgrade')?.toLowerCase() !== 'websocket') {
    throw new ApiError(426, 'upgrade_required', 'Open this as a WebSocket.');
  }
  const key = keyOf(env);
  const url = sttUrl(env, new URL(request.url).searchParams);
  // Workers open WebSockets over fetch, with an https address.
  url.protocol = 'https:';
  let upstream: Response;
  try {
    upstream = await fetch(url, { headers: { upgrade: 'websocket', 'x-api-key': key } });
  } catch {
    throw voiceUnavailable();
  }
  // Cloudflare's upgraded responses carry the socket; typed loosely so the app's tests read this too.
  const socket = (upstream as Response & { webSocket?: unknown }).webSocket;
  if (upstream.status !== 101 || !socket) {
    console.warn(JSON.stringify({ what: 'listen: cartesia refused', status: upstream.status }));
    throw voiceUnavailable();
  }
  // A browser won't open the socket unless the answer names one of the protocols it asked for.
  // Only the app's own is named, never the one carrying the ticket.
  if (offersListenProtocol(request)) {
    return new Response(null, {
      status: 101,
      webSocket: socket,
      headers: { 'sec-websocket-protocol': LISTEN_PROTOCOL },
    } as ResponseInit);
  }
  return upstream;
}

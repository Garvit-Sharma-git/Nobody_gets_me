import type { SpeechListener } from '@/application/ports/speech';
import { cartesiaOr, readMessage, transcriptOf } from '@/infrastructure/voice/cartesia-listener';

import { offersListenProtocol, tokenOf } from '../worker/src/tokens';
import { sttUrl, ttsBody, voiceId } from '../worker/src/voice';

const VOICES = JSON.stringify({
  female: { calm: 'f-calm', warm: 'f-warm', clear: 'f-clear' },
  male: { calm: 'm-calm', warm: 'm-warm', clear: 'm-clear' },
});
const env = { CARTESIA_API_KEY: 'sk_car_test', CARTESIA_VOICES: VOICES };

describe('Cartesia on the phone', () => {
  test('reads only the messages it knows', () => {
    expect(readMessage('{"type":"transcript","text":" I feel","is_final":false}')).toEqual({
      kind: 'words',
      text: ' I feel',
      final: false,
    });
    expect(readMessage('{"type":"done"}')).toEqual({ kind: 'done' });
    expect(readMessage('{"type":"error","message":"x"}')).toEqual({ kind: 'error' });
    expect(readMessage('not json')).toEqual({ kind: 'other' });
    expect(readMessage(new ArrayBuffer(2))).toEqual({ kind: 'other' });
  });

  test('joins final words as sent, with the piece still being heard after them', () => {
    const words = transcriptOf();
    words.add('They haven’t', false);
    expect(words.text).toBe('They haven’t');
    words.add('They haven’t replied', true);
    words.add(' since', false);
    expect(words.text).toBe('They haven’t replied since');
    words.add(' since Tuesday.', true);
    expect(words.text).toBe('They haven’t replied since Tuesday.');
  });

  test('uses the phone’s own recognizer where Cartesia can’t listen', async () => {
    const phone: SpeechListener = {
      canListen: jest.fn(async () => true),
      allowListening: jest.fn(async () => true),
      listen: jest.fn(async () => null),
      routeAudio: jest.fn(() => false),
      releaseAudio: jest.fn(),
    };
    const listener = cartesiaOr(phone);
    await expect(listener.canListen()).resolves.toBe(true);
    expect(phone.canListen).toHaveBeenCalled();
    expect(listener.routeAudio(true)).toBe(false);
  });
});

describe('Cartesia in the Worker', () => {
  test('speaks a line in the chosen voice, with emails and numbers removed', () => {
    const body = ttsBody(env, {
      text: 'You said they wrote from sam@example.com.',
      voice: { gender: 'male', style: 'calm' },
    });
    expect(body.voice).toEqual({ id: 'm-calm' });
    expect(body.transcript).not.toMatch(/sam@/);
    expect(body.output_format.container).toBe('mp3');
    expect(body.generation_config.speed).toBeLessThan(1);
  });

  test('refuses to run without voices set up', () => {
    expect(() => voiceId({ CARTESIA_API_KEY: 'k' }, 'female', 'warm')).toThrow();
  });

  test('listens at the phone’s sample rate, and only a sensible one', () => {
    const url = sttUrl(env, new URLSearchParams('sample_rate=16000&language=en'));
    expect(url.searchParams.get('model')).toBe('ink-whisper');
    expect(url.searchParams.get('encoding')).toBe('pcm_s16le');
    expect(url.searchParams.get('sample_rate')).toBe('16000');
    expect(url.searchParams.has('api_key')).toBe(false);
    expect(() => sttUrl(env, new URLSearchParams('sample_rate=999999'))).toThrow();
    expect(() => sttUrl(env, new URLSearchParams('sample_rate=16000&language=e%22'))).toThrow();
  });
});

describe('Cartesia in the web app', () => {
  const opening = (headers: Record<string, string>) =>
    new Request('https://worker.example/listen?sample_rate=16000', { headers });

  test('a browser signs in to listening with its token as a protocol, never in the address', () => {
    const browser = opening({ 'sec-websocket-protocol': 'nobody-gets-me, auth.header.body.sig' });
    expect(offersListenProtocol(browser)).toBe(true);
    expect(tokenOf(browser)).toBe('header.body.sig');
    // The phone's header still wins, and a phone asks for no protocol.
    const phone = opening({ authorization: 'Bearer phone.token' });
    expect(tokenOf(phone)).toBe('phone.token');
    expect(offersListenProtocol(phone)).toBe(false);
    expect(tokenOf(opening({}))).toBeUndefined();
  });
});

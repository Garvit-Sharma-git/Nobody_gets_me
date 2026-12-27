import type { SpeechListener } from '@/application/ports/speech';
import { ENABLE_REMOTE_VOICE } from '@/config/features';
import { PRIVACY_NOTICE } from '@/domain/privacy/notice';
import { speechListener as phoneListener } from '@/infrastructure/device/speech-listener';
import { voiceMap } from '@/infrastructure/device/speech-voice';
import { cartesiaOr, readMessage, transcriptOf } from '@/infrastructure/voice/cartesia-listener';

import { offersListenProtocol, ticketOf, tokenOf } from '../worker/src/tokens';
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

  test('listening is opened with a ticket, never with the account’s own token', () => {
    const browser = opening({ 'sec-websocket-protocol': 'nobody-gets-me, ticket.abc_123' });
    expect(offersListenProtocol(browser)).toBe(true);
    expect(ticketOf(browser)).toBe('abc_123');
    expect(tokenOf(browser)).toBeUndefined();
    const phone = opening({ authorization: 'Ticket abc_123' });
    expect(ticketOf(phone)).toBe('abc_123');
    expect(tokenOf(phone)).toBeUndefined();
    expect(offersListenProtocol(phone)).toBe(false);
    expect(ticketOf(opening({ authorization: 'Bearer header.body.sig' }))).toBeUndefined();
    expect(
      ticketOf(opening({ 'sec-websocket-protocol': 'nobody-gets-me, auth.header.body.sig' })),
    ).toBeUndefined();
  });
});

describe('while remote voice is off', () => {
  test('no build can switch it on by itself', () => {
    const before = { ...process.env };
    process.env.EXPO_PUBLIC_USE_REMOTE_AI = '1';
    process.env.EXPO_PUBLIC_USE_CLOUD_VOICE = '1';
    process.env.EXPO_PUBLIC_AI_URL = 'https://ai.example.workers.dev';
    try {
      jest.isolateModules(() => {
        const load = (path: string) => jest.requireActual(path);
        expect(load('@/infrastructure/backend/env').isCloudVoiceOn).toBe(true);
        const used = load('@/composition/device');
        expect(used.speechVoice).toBe(load('@/infrastructure/device/speech-voice').speechVoice);
        expect(used.speechListener).toBe(
          load('@/infrastructure/device/speech-listener').speechListener,
        );
      });
    } finally {
      process.env = before;
    }
    expect(ENABLE_REMOTE_VOICE).toBe(false);
  });

  test('the privacy notice names Cartesia only when voice is sent there', () => {
    expect(/Cartesia/.test(JSON.stringify(PRIVACY_NOTICE))).toBe(ENABLE_REMOTE_VOICE);
  });

  test('the phone listens only when it can do it by itself', async () => {
    const { ExpoSpeechRecognitionModule: phone } = jest.requireMock('expo-speech-recognition');
    const handlers = { onText: jest.fn(), onEnd: jest.fn(), onError: jest.fn() };
    const onDevice = jest.spyOn(phone, 'supportsOnDeviceRecognition').mockReturnValue(false);
    const start = jest.spyOn(phone, 'start');
    try {
      expect(await phoneListener.canListen()).toBe(false);
      expect(await phoneListener.listen(handlers)).toBeNull();
      expect(start).not.toHaveBeenCalled();
      onDevice.mockReturnValue(true);
      expect(await phoneListener.canListen()).toBe(true);
      (await phoneListener.listen(handlers))?.abort();
      expect(start).toHaveBeenCalledWith(
        expect.objectContaining({ requiresOnDeviceRecognition: true }),
      );
    } finally {
      onDevice.mockRestore();
      start.mockRestore();
    }
  });

  test('voices that send lines away to be spoken are never picked', () => {
    const voice = (identifier: string, extra = {}) =>
      ({ identifier, name: identifier, language: 'en-US', quality: 'Default', ...extra }) as never;
    const map = voiceMap(
      [
        voice('Google US English female', { localService: false }),
        voice('en-us-x-tpf-network'),
        voice('en-us-x-tpf-local'),
      ],
      'en-us',
    );
    expect(map.female.calm.identifier).toBe('en-us-x-tpf-local');
    expect(map.male.calm.identifier).toBe('en-us-x-tpf-local');
  });
});

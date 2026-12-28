import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Sharing from 'expo-sharing';
import { Platform } from 'react-native';

import { auth } from '@/composition/auth';
import { heldElsewhere } from '@/composition/account';
import {
  useCallsStore,
  useFeedbackStore,
  useOnboardingStore,
  useReflectionsStore,
} from '@/composition/stores';
import { clearThisPhone, exportData } from '@/composition/use-cases';
import type { Call } from '@/domain/calls/types';
import { sampleReflections } from '@/domain/cards/samples';
import type { Reflection } from '@/domain/cards/types';
import { COUNTS_MISSING } from '@/domain/privacy/export';

/** "Download my data": everything kept is in the file, and no unencrypted copy stays behind. */
const files: Map<string, string> = jest.requireMock('expo-file-system').__written;
const share = jest.mocked(Sharing.shareAsync);
/** What the share sheet was handed, read while it was open. */
let handed: { name: string; contents: string; mimeType?: string } | null;

const chat: Reflection = {
  ...sampleReflections()[0],
  title: 'chat title',
  summary: 'chat summary',
  unknowns: ['an unknown'],
  perspectives: ['first view', 'second view'],
  honestQuestion: 'honest question?',
  words: { text: 'what I wrote ’“🙂', answers: [{ question: 'asked?', answer: 'answered' }] },
  conversation: [
    { from: 'you', text: 'I said this' },
    { from: 'guide', text: 'it said that' },
  ],
  revisits: [
    { at: '2026-12-20T10:00:00.000Z', stepTaken: 'yes', happened: 'it went', seeNow: 'clearer' },
  ],
};
const call: Call = {
  id: 'c1',
  startedAt: '2026-12-21T10:00:00.000Z',
  endedAt: '2026-12-21T10:05:00.000Z',
  voice: 'calm',
  input: 'voice',
  lines: [
    { id: 't1', speaker: 'you', text: 'spoken words', at: '2026-12-21T10:00:01.000Z' },
    { id: 't2', speaker: 'guide', text: 'guide words', at: '2026-12-21T10:00:02.000Z' },
  ],
  concern: null,
  session: null,
  pending: 'last words',
  reflectionId: null,
};
const everyWord = [
  ...['sam@example.com', 'chat title', 'chat summary', 'an unknown', 'first view', 'second view'],
  ...['honest question?', 'what I wrote ’“🙂', 'asked?', 'answered', 'I said this', 'it said that'],
  ...['it went', 'clearer', 'spoken words', 'guide words', 'last words', 'feedback note'],
];

beforeEach(async () => {
  jest.restoreAllMocks();
  handed = null;
  share.mockReset().mockImplementation(async (uri, options) => {
    handed = {
      name: uri.split('/').at(-1)!,
      contents: files.get(uri)!,
      mimeType: options?.mimeType,
    };
  });
  await auth.load();
  await auth.logIn('sam@example.com', 'password');
  useReflectionsStore.setState({ reflections: [chat] });
  useCallsStore.setState({ calls: [call] });
  useFeedbackStore.setState({
    items: [
      {
        id: 'f1',
        at: '2026-12-22T10:00:00.000Z',
        place: 'card',
        reason: 'inaccurate',
        note: 'feedback note',
      },
    ],
  });
});

test.each(['to-read', 'data'] as const)('the "%s" file has everything kept', async (format) => {
  const result = await exportData(format, new Date('2026-12-27T12:00:00Z'));
  expect(result).toEqual({ ok: true, countsMissing: false });
  for (const words of everyWord) {
    expect(handed!.contents).toContain(words);
  }
  // The name says nothing about what's inside.
  expect(handed!.name).toBe(`nobody-gets-me-2026-12-27.${format === 'data' ? 'json' : 'txt'}`);
});

test('the data file is JSON with each record whole', async () => {
  await exportData('data');
  const data = JSON.parse(handed!.contents);
  expect(data.savedChats).toEqual([chat]);
  expect(data.calls).toEqual([call]);
  expect(data.setup.supportMode).toBe(useOnboardingStore.getState().supportMode);
  expect(handed!.mimeType).toBe('application/json');
});

test('if the server can’t be reached, the rest is there and the file says what isn’t', async () => {
  jest.spyOn(heldElsewhere, 'counts').mockRejectedValue(new Error('offline'));
  expect(await exportData('to-read')).toEqual({ ok: true, countsMissing: true });
  expect(handed!.contents).toContain(COUNTS_MISSING);
  expect(handed!.contents).toContain('chat title');
  await exportData('data');
  expect(JSON.parse(handed!.contents).note).toBe(COUNTS_MISSING);
});

test('no file is made if anything saved couldn’t be read', async () => {
  jest.useFakeTimers();
  jest.spyOn(useCallsStore.persist, 'hasHydrated').mockReturnValue(false);
  const result = exportData('to-read');
  await jest.advanceTimersByTimeAsync(3000);
  expect(await result).toEqual({ ok: false, reason: 'unreadable' });
  jest.useRealTimers();
  expect(share).not.toHaveBeenCalled();
});

describe('the unencrypted copy', () => {
  afterEach(() => {
    jest.useRealTimers();
    Platform.OS = 'ios';
  });

  test('is gone as soon as the share sheet closes, or fails', async () => {
    await exportData('to-read');
    expect(files.size).toBe(0);
    share.mockRejectedValue(new Error('no'));
    expect(await exportData('to-read')).toEqual({ ok: false, reason: 'not-offered' });
    expect(files.size).toBe(0);
  });

  test('stays ten minutes on Android, where the other app may still be reading it', async () => {
    Platform.OS = 'android';
    jest.useFakeTimers();
    await exportData('to-read');
    expect(files.size).toBe(1);
    await jest.advanceTimersByTimeAsync(10 * 60 * 1000);
    expect(files.size).toBe(0);
  });

  test('goes with everything else when this phone is cleared', async () => {
    Platform.OS = 'android';
    await exportData('to-read');
    expect(files.size).toBe(1);
    await clearThisPhone();
    expect(files.size).toBe(0);
    await AsyncStorage.clear();
  });
});

import { createHash, scryptSync } from 'node:crypto';

import { localHelp } from '@/composition/device';
import { useLockStore, usePlansStore } from '@/composition/stores';
import { freeSessionsLeft } from '@/domain/plans/plans';
import { REVISIT_TEXT, revisitTime } from '@/domain/reminders/revisit';
import { HELP, helplineLabel, regionFrom, spokenNumber } from '@/domain/safety/helplines';
import { scheduleRevisit } from '@/infrastructure/device/reminders';
import { genderOf, voiceMap } from '@/infrastructure/device/speech-voice';
import {
  checkPin,
  clearPin,
  readLock,
  savePin,
  strengthenLock,
} from '@/infrastructure/storage/pin-vault';

describe('revisit reminders', () => {
  test('land on the chosen day, at the same time', () => {
    expect(revisitTime('tomorrow', new Date(2026, 11, 14, 18, 30))).toEqual(
      new Date(2026, 11, 15, 18, 30),
    );
    expect(revisitTime('next-week', new Date(2026, 11, 14, 9, 0))).toEqual(
      new Date(2026, 11, 21, 9, 0),
    );
  });

  test('never between 10 pm and 8 am', () => {
    expect(revisitTime('three-days', new Date(2026, 11, 14, 23, 15))).toEqual(
      new Date(2026, 11, 17, 10, 0),
    );
    expect(revisitTime('tomorrow', new Date(2026, 11, 14, 6, 0))).toEqual(
      new Date(2026, 11, 15, 10, 0),
    );
  });

  test('say nothing personal on the lock screen', async () => {
    const Notifications = jest.requireMock('expo-notifications');
    await scheduleRevisit('card-1', new Date(2026, 11, 16, 10, 0));
    expect(Notifications.scheduleNotificationAsync).toHaveBeenCalledWith(
      expect.objectContaining({ content: { body: REVISIT_TEXT, data: { revisit: 'card-1' } } }),
    );
    expect(REVISIT_TEXT).toBe('You asked to revisit this today. Would you like to check in?');
  });
});

describe('helplines', () => {
  test('follow the phone’s region', () => {
    expect(regionFrom('US')).toBe('US');
    expect(regionFrom('PR')).toBe('US');
    expect(regionFrom('gb')).toBe('GB');
    expect(regionFrom('IN')).toBe('IN');
    expect(regionFrom('DE')).toBe('other');
    expect(regionFrom(null)).toBe('other');
    expect(localHelp()).toBe(HELP.US);
  });

  test('put the crisis line first, and abuse lines first for abuse', () => {
    expect(HELP.US.crisis[0].number).toBe('988');
    expect(HELP.US.abuse[0].number).toBe('1-800-799-7233');
    expect(HELP.GB.crisis[0].number).toBe('116 123');
    expect(HELP.GB.youth[0].number).toBe('0800 1111');
    expect(HELP.other.crisis[0].url).toBe('https://findahelpline.com');
  });

  test('read numbers digit by digit, and say how to reach a text line', () => {
    expect(spokenNumber('116 123')).toBe('1 1 6 1 2 3');
    expect(helplineLabel(HELP.US.crisis[0])).toBe('Call 988 Lifeline on 9 8 8');
    expect(helplineLabel(HELP.US.crisis[1])).toBe('Text HOME to 7 4 1 7 4 1, Crisis Text Line');
  });
});

describe('the app lock', () => {
  test('keeps only a salted hash, and checks the PIN against it', async () => {
    await savePin('2580', false);
    const stored = await readLock();
    expect(stored?.hash).not.toContain('2580');
    expect((await checkPin('2580')).ok).toBe(true);
    expect((await checkPin('1111')).ok).toBe(false);
  });

  test('makes guessing slow: after five wrong PINs, even the right one has to wait', async () => {
    await savePin('2580', false);
    const now = Date.now();
    for (let attempt = 1; attempt < 5; attempt += 1) {
      expect(await checkPin('1111', now)).toEqual({ ok: false, waitUntil: 0 });
    }
    const { waitUntil } = await checkPin('1111', now);
    expect(waitUntil).toBe(now + 30_000);
    expect((await checkPin('2580', now + 29_000)).ok).toBe(false);
    // Each further wrong one waits longer, and the right one clears the count.
    expect((await checkPin('1111', waitUntil)).waitUntil).toBe(waitUntil + 60_000);
    expect((await checkPin('2580', waitUntil + 60_000)).ok).toBe(true);
    expect(await checkPin('1111', now)).toEqual({ ok: false, waitUntil: 0 });
  });

  test('stays locked when the keystore can’t be read, but only if a lock was set', async () => {
    const SecureStore = jest.requireMock('expo-secure-store');
    await savePin('2580', true);
    SecureStore.getItemAsync.mockRejectedValueOnce(new Error('keystore'));
    await useLockStore.getState().load();
    expect(useLockStore.getState()).toMatchObject({ loaded: true, enabled: true, locked: true });

    await useLockStore.getState().disable();
    SecureStore.getItemAsync.mockRejectedValueOnce(new Error('keystore'));
    await useLockStore.getState().load();
    expect(useLockStore.getState()).toMatchObject({ loaded: true, enabled: false, locked: false });
  });
});

describe('how the PIN is hashed', () => {
  const sha256 = (text: string) => createHash('sha256').update(text).digest('hex');
  const SecureStore = jest.requireMock('expo-secure-store');
  /** A lock as it was stored before scrypt. */
  const before = { salt: 'old-salt', hash: sha256('old-salt:2580'), biometrics: true };
  const plant = (lock: object) => SecureStore.setItemAsync('ngm.lock', JSON.stringify(lock));

  test('with scrypt, exactly as Node’s own scrypt does it', async () => {
    await savePin('2580', false);
    const { salt, hash, cost } = (await readLock())!;
    expect(cost).toEqual({ N: 4096, r: 8, p: 1 });
    expect(hash).toBe(scryptSync(sha256(`${salt}:2580`), salt, 32, cost).toString('hex'));
  });

  test('a lock from before is upgraded as the app opens, and keeps its PIN and settings', async () => {
    await plant({ ...before, wrongTries: 2 });
    await useLockStore.getState().load();
    expect(useLockStore.getState()).toMatchObject({ enabled: true, biometrics: true });
    await strengthenLock();

    const stored = await readLock();
    expect(stored).toMatchObject({ biometrics: true, wrongTries: 2, cost: { N: 4096 } });
    expect(JSON.stringify(stored)).not.toContain(before.hash);
    expect((await checkPin('1111')).ok).toBe(false);
    expect((await checkPin('2580')).ok).toBe(true);
  });

  test('an upgrade that can’t be saved still opens with the PIN, and is tried again', async () => {
    await plant(before);
    SecureStore.setItemAsync.mockRejectedValueOnce(new Error('full'));
    await strengthenLock();
    expect(await readLock()).toEqual(before);
    expect((await checkPin('2580')).ok).toBe(true);
    expect((await readLock())?.cost).toBeDefined();
  });

  test('an upgrade never brings back a lock that was just turned off', async () => {
    await plant(before);
    await Promise.all([strengthenLock(), clearPin()]);
    expect(await readLock()).toBeNull();
  });

  test('PINs tried at once each count, and one is counted before it’s checked', async () => {
    await savePin('2580', false);
    const tries = await Promise.all(Array.from({ length: 6 }, () => checkPin('1111')));
    expect(tries[5].waitUntil).toBeGreaterThan(0);
    expect((await readLock())?.wrongTries).toBe(5);

    await savePin('2580', false);
    SecureStore.setItemAsync.mockClear();
    await checkPin('2580');
    const writes = SecureStore.setItemAsync.mock.calls.map(([, value]: string[]) =>
      JSON.parse(value),
    );
    expect(writes[0].wrongTries).toBe(1);
    expect(writes[1].wrongTries).toBeUndefined();
  });
});

describe('free sessions', () => {
  test('two to try', () => {
    usePlansStore.getState().reset();
    expect(freeSessionsLeft(usePlansStore.getState())).toBe(2);
    usePlansStore.getState().recordSession();
    expect(freeSessionsLeft(usePlansStore.getState())).toBe(1);
    usePlansStore.getState().recordSession();
    expect(freeSessionsLeft(usePlansStore.getState())).toBe(0);
  });

  test('once: a new month doesn’t bring them back', () => {
    usePlansStore.getState().reset();
    usePlansStore.getState().recordSession(new Date(2026, 10, 30));
    usePlansStore.getState().recordSession(new Date(2026, 11, 1));
    expect(freeSessionsLeft(usePlansStore.getState())).toBe(0);
  });
});

describe('female and male call voices', () => {
  const voice = (identifier: string, name = identifier, language = 'en-US') =>
    ({ identifier, name, language, quality: 'Default' }) as Parameters<typeof genderOf>[0];

  test('reads whether a voice is female or male from its name', () => {
    expect(genderOf(voice('com.apple.voice.compact.en-US.Samantha', 'Samantha'))).toBe('female');
    expect(genderOf(voice('com.apple.voice.compact.en-GB.Daniel', 'Daniel'))).toBe('male');
    expect(genderOf(voice('Google UK English Female'))).toBe('female');
    expect(genderOf(voice('Google UK English Male'))).toBe('male');
    expect(genderOf(voice('en-us-x-iom-local'))).toBe('male');
    expect(genderOf(voice('en-us-x-tpf-network'))).toBe('female');
    expect(genderOf(voice('en-US-language'))).toBeNull();
  });

  test('a phone without a male voice moves a neutral one lower, and skips novelty voices', () => {
    const map = voiceMap(
      [
        voice('com.apple.speech.synthesis.voice.Bubbles', 'Bubbles'),
        voice('samantha', 'Samantha'),
        voice('neutral', 'en-US-language'),
      ],
      'en-us',
    );
    expect(map.female.warm).toEqual({ identifier: 'samantha', matched: true });
    expect(map.male.calm).toEqual({ identifier: 'neutral', matched: false });
  });
});

describe('speech recognition in Expo Go', () => {
  test('is skipped without loading the package when its native module is missing', async () => {
    const modules = (globalThis as { expo: { modules: Record<string, unknown> } }).expo.modules;
    const present = modules.ExpoSpeechRecognition;
    delete modules.ExpoSpeechRecognition;
    try {
      await jest.isolateModulesAsync(async () => {
        // A fresh copy of the module, which hasn't looked for the recognizer yet.
        // eslint-disable-next-line @typescript-eslint/no-require-imports
        const { canListen, listen } = require('@/infrastructure/device/speech-listener');
        expect(await canListen()).toBe(false);
        expect(await listen({ onText: () => {}, onEnd: () => {}, onError: () => {} })).toBeNull();
      });
    } finally {
      modules.ExpoSpeechRecognition = present;
    }
  });
});

describe('reading photos in Expo Go', () => {
  test('is skipped without loading the package when its native module is missing', async () => {
    const modules = (globalThis as { expo: { modules: Record<string, unknown> } }).expo.modules;
    const present = modules.ExpoTextExtractor;
    delete modules.ExpoTextExtractor;
    try {
      await jest.isolateModulesAsync(async () => {
        // A fresh copy of the module, which hasn't looked for text recognition yet.
        // eslint-disable-next-line @typescript-eslint/no-require-imports
        const { canReadPhotos, readPhotoWords } = require('@/infrastructure/device/photo-reader');
        expect(canReadPhotos()).toBe(false);
        expect(await readPhotoWords('file:///cache/ImagePicker/shot.jpg')).toEqual({
          kind: 'failed',
        });
      });
    } finally {
      modules.ExpoTextExtractor = present;
    }
  });
});

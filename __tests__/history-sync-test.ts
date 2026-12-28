import AsyncStorage from '@react-native-async-storage/async-storage';
import { createStore } from 'zustand/vanilla';

import type { HistoryKeys, HistoryLock, SyncLedger } from '@/application/ports/history-sync';
import type { AccountRecord } from '@/application/ports/account-record';
import type { AuthUser } from '@/application/ports/auth';
import type { CallsState, CardsState, PreferencesState } from '@/application/ports/state';
import { createPreferenceSync } from '@/application/preferences/preference-sync';
import { createHistorySync, LOOK_EVERY_MS } from '@/application/sync/history-sync';
import type { Call } from '@/domain/calls/types';
import { sampleReflections } from '@/domain/cards/samples';
import type { Reflection } from '@/domain/cards/types';
import { DEFAULT_PREFERENCES, syncedPreferencesOf } from '@/domain/preferences/preferences';
import {
  entryKey,
  fingerprint,
  forSync,
  type LocalEntry,
  mergeRemote,
  placed,
} from '@/domain/sync/history';
import { normalizeRecoveryKey, recoveryKeyFrom } from '@/domain/sync/recovery-key';
import { demoHistoryFor, demoHistoryRemote } from '@/infrastructure/sync/demo-history-remote';
import { historyKeys } from '@/infrastructure/sync/history-keys';

/**
 * The history on every device: two phones on one account, with the real encryption and a stand-in
 * for the server that keeps what it's sent, so the test can look at what the server sees.
 */

const UID = 'account-1';
demoHistoryFor(() => UID);

/** What the server holds, as it holds it. */
async function server(): Promise<{
  key: { keyId: string; sealed: string } | null;
  items: Record<string, { data: string | null }>;
}> {
  return JSON.parse((await AsyncStorage.getItem(`ngm.demo-history.${UID}`)) ?? '{"items":{}}');
}

function cardsStore(initial: Reflection[] = []) {
  return createStore<CardsState>()((set) => ({
    reflections: initial,
    add: (reflection) => set((state) => ({ reflections: [reflection, ...state.reflections] })),
    put: (reflection) =>
      set((state) => ({ reflections: placed(state.reflections, reflection, (r) => r.savedAt) })),
    update: (id, changes) =>
      set((state) => ({
        reflections: state.reflections.map((r) => (r.id === id ? { ...r, ...changes } : r)),
      })),
    addRevisit: () => {},
    setReminder: (id, reminder) =>
      set((state) => ({
        reflections: state.reflections.map((r) => (r.id === id ? { ...r, reminder } : r)),
      })),
    remove: (id) => set((state) => ({ reflections: state.reflections.filter((r) => r.id !== id) })),
    clear: () => set({ reflections: [] }),
  }));
}

function callsStore(initial: Call[] = []) {
  return createStore<CallsState>()((set) => ({
    calls: initial,
    begin: (call) => set((state) => ({ calls: [call, ...state.calls] })),
    put: (call) => set((state) => ({ calls: placed(state.calls, call, (c) => c.startedAt) })),
    addLine: () => {},
    update: (id, changes) =>
      set((state) => ({ calls: state.calls.map((c) => (c.id === id ? { ...c, ...changes } : c)) })),
    finish: () => {},
    remove: (id) => set((state) => ({ calls: state.calls.filter((c) => c.id !== id) })),
    clear: () => set({ calls: [] }),
  }));
}

const aCall = (id: string, ended = true): Call => ({
  id,
  startedAt: '2026-12-20T19:00:00.000Z',
  endedAt: ended ? '2026-12-20T19:10:00.000Z' : null,
  voice: 'warm',
  gender: 'female',
  input: 'voice',
  lines: [{ id: 't1', speaker: 'you', text: 'I keep thinking about the message', at: 'x' }],
  concern: null,
  session: null,
  reflectionId: null,
});

/** One phone: its own stores, keystore and ledger, with the real encryption. */
function phone(cards: Reflection[] = [], calls: Call[] = [], stored?: () => Promise<void>) {
  const kept = new Map<string, { lock: HistoryLock; recoveryKey: string }>();
  const keys: HistoryKeys = {
    create: historyKeys.create,
    unseal: historyKeys.unseal,
    keep: async (uid, lock, recoveryKey) => void kept.set(uid, { lock, recoveryKey }),
    kept: async (uid) => kept.get(uid) ?? null,
    forget: async () => kept.clear(),
  };
  let ledger: SyncLedger | null = null;
  const cancelRevisit = jest.fn(async () => {});
  const stores = { cards: cardsStore(cards), calls: callsStore(calls) };
  let loaded!: () => void;
  const reading = new Promise<void>((resolve) => (loaded = resolve));
  const sync = createHistorySync({
    remote: demoHistoryRemote,
    keys,
    ledger: {
      load: async () => ledger,
      save: async (next) => void (ledger = next),
      clear: async () => void (ledger = null),
    },
    ...stores,
    scheduler: { cancelRevisit },
    loaded: () => reading,
    stored,
  });
  return { ...stores, sync, kept, cancelRevisit, loaded, ledger: () => ledger };
}

/** Lets the account answer and a pass finish. */
async function settle(device: ReturnType<typeof phone>) {
  for (let i = 0; i < 5; i += 1) {
    await new Promise((resolve) => setTimeout(resolve, 0));
    await device.sync.flush();
  }
}

let clock = Date.parse('2026-12-25T12:00:00.000Z');
/** Comes back to the app later, so it looks for changes again. */
async function comeBack(device: ReturnType<typeof phone>) {
  clock += LOOK_EVERY_MS + 1;
  device.sync.look();
  await settle(device);
}

beforeEach(async () => {
  await AsyncStorage.clear();
  jest.spyOn(Date, 'now').mockImplementation(() => clock);
});

afterEach(() => {
  jest.restoreAllMocks();
});

/** Phone A turns the history on, and says it saved the key. */
async function turnOn(device: ReturnType<typeof phone>) {
  device.loaded();
  device.sync.start(UID);
  await settle(device);
  expect(device.sync.status()).toBe('off');
  const recoveryKey = await device.sync.prepare();
  expect(await device.sync.confirm()).toBe('on');
  await settle(device);
  return recoveryKey!;
}

describe('recovery keys', () => {
  test('are 24 characters in six groups, and read back however they’re typed', () => {
    const key = recoveryKeyFrom(new Uint8Array(15).fill(255));
    expect(key).toMatch(/^[0-9A-Z]{4}(-[0-9A-Z]{4}){5}$/);
    const random = recoveryKeyFrom(new Uint8Array([...Array(15)].map((_, i) => i * 17)));
    expect(normalizeRecoveryKey(random.toLowerCase().replace(/-/g, ' '))).toBe(random);
    expect(normalizeRecoveryKey('o000-0000-0000-0000-0000-000l')).toBe(
      '0000-0000-0000-0000-0000-0001',
    );
    expect(normalizeRecoveryKey('too-short')).toBeNull();
    expect(normalizeRecoveryKey('UUUU-0000-0000-0000-0000-0000')).toBeNull();
  });
});

describe('what’s sent', () => {
  test('a reminder goes without the phone’s notification, and a call only once it’s ended', () => {
    const [card] = sampleReflections();
    const reminded = {
      ...card,
      reminder: { at: '2026-12-30T10:00:00.000Z', notificationId: 'n1' },
    };
    expect(forSync({ kind: 'card', item: reminded })).toEqual({
      kind: 'card',
      item: { ...reminded, reminder: { at: '2026-12-30T10:00:00.000Z', notificationId: null } },
    });
    expect(forSync({ kind: 'call', item: aCall('c1', false) })).toBeNull();
    expect(forSync({ kind: 'call', item: aCall('c1') })).not.toBeNull();
  });

  test('a change made here is kept over the account’s, and a deletion here stays deleted', () => {
    const [card] = sampleReflections();
    const key = entryKey('card', card.id);
    const entry = (title: string) => ({ kind: 'card' as const, item: { ...card, title } });
    const local = (title: string): LocalEntry => ({
      key,
      print: fingerprint(JSON.stringify(entry(title))),
      entry: entry(title),
    });
    const synced = { [key]: { name: 'n', print: local('old').print } };
    const remote = { name: 'n', entry: entry('theirs'), print: local('theirs').print };

    // Unchanged here: theirs wins.
    expect(mergeRemote(new Map([[key, local('old')]]), synced, [remote]).take).toEqual([
      entry('theirs'),
    ]);
    // Changed here too: this phone's stays, to be sent again.
    expect(mergeRemote(new Map([[key, local('mine')]]), synced, [remote]).take).toEqual([]);
    // Deleted here and not yet sent: it doesn't come back.
    expect(mergeRemote(new Map(), synced, [remote]).take).toEqual([]);
    // Deleted elsewhere, unchanged here: it goes.
    expect(
      mergeRemote(new Map([[key, local('old')]]), synced, [{ name: 'n', entry: null }]).drop,
    ).toEqual([{ kind: 'card', id: card.id }]);
  });
});

describe('history keys', () => {
  test('an entry opens only under its own name and account, and only with the right key', async () => {
    const { lock, recoveryKey, key } = await historyKeys.create(UID);
    const name = await lock.nameOf('card:1');
    expect(name).toMatch(/^[0-9a-f]{64}$/);
    expect(await lock.nameOf('card:1')).toBe(name);
    expect(await lock.nameOf('card:2')).not.toBe(name);
    const sealed = await lock.seal(name, 'what I wrote');
    expect(await lock.open(name, sealed)).toBe('what I wrote');
    expect(await lock.open(await lock.nameOf('card:2'), sealed)).toBeNull();

    const same = await historyKeys.unseal(UID, key, recoveryKey);
    expect(await same?.open(name, sealed)).toBe('what I wrote');
    const elsewhere = await historyKeys.unseal('account-2', key, recoveryKey);
    expect(elsewhere).toBeNull();
    const other = recoveryKeyFrom(new Uint8Array(15));
    expect(await historyKeys.unseal(UID, key, other)).toBeNull();
  });
});

describe('two phones on one account', () => {
  test('the server sees only sealed entries, never what’s in them', async () => {
    const cards = sampleReflections();
    const a = phone(cards, [aCall('c1'), aCall('c2', false)]);
    await turnOn(a);
    const { key, items } = await server();
    expect(key?.keyId).toMatch(/^[0-9a-f]{32}$/);
    const stored = Object.entries(items);
    // Every card, and the one call that ended.
    expect(stored).toHaveLength(cards.length + 1);
    for (const [name, { data }] of stored) {
      expect(name).toMatch(/^[0-9a-f]{64}$/);
      expect(data).not.toContain(cards[0].title);
      expect(data).not.toContain('thinking about the message');
    }
    expect(JSON.stringify(key)).not.toContain(a.sync.recoveryKey());
  });

  test('a new phone asks for the key once, and then has the same history', async () => {
    const cards = sampleReflections();
    const a = phone(cards, [aCall('c1')]);
    const recoveryKey = await turnOn(a);

    const b = phone();
    b.loaded();
    b.sync.start(UID);
    await settle(b);
    expect(b.sync.status()).toBe('needs-key');
    expect(await b.sync.restore('0000-0000-0000-0000-0000-0000')).toBe('wrong-key');
    expect(await b.sync.restore('not a key')).toBe('wrong-key');
    expect(await b.sync.restore(recoveryKey.toLowerCase().replace(/-/g, ''))).toBe('on');
    await settle(b);
    expect(b.cards.getState().reflections.map((r) => r.id)).toEqual(
      a.cards.getState().reflections.map((r) => r.id),
    );
    expect(b.cards.getState().reflections[0]).toEqual(a.cards.getState().reflections[0]);
    expect(b.calls.getState().calls.map((c) => c.id)).toEqual(['c1']);
    expect(b.sync.recoveryKey()).toBe(recoveryKey);
  });

  test('what comes in is called synced only once the phone has written it down', async () => {
    const a = phone(sampleReflections());
    const recoveryKey = await turnOn(a);
    let written!: () => void;
    const b = phone([], [], () => new Promise<void>((resolve) => (written = resolve)));
    b.loaded();
    b.sync.start(UID);
    await settle(b);
    const restoring = b.sync.restore(recoveryKey);
    for (let i = 0; i < 20; i += 1) {
      await new Promise((resolve) => setTimeout(resolve, 0));
    }
    // The cards are on screen, but until they're written, a reload must not take them as deleted.
    expect(b.cards.getState().reflections.length).toBeGreaterThan(0);
    expect(b.ledger()?.synced ?? {}).toEqual({});
    written();
    expect(await restoring).toBe('on');
    await settle(b);
    expect(Object.keys(b.ledger()?.synced ?? {}).length).toBeGreaterThan(0);
  });

  test('changes and deletions on one phone reach the other', async () => {
    const cards = sampleReflections();
    const a = phone(cards);
    const recoveryKey = await turnOn(a);
    const b = phone();
    b.loaded();
    b.sync.start(UID);
    await settle(b);
    await b.sync.restore(recoveryKey);
    await settle(b);

    const [first, second] = cards;
    b.cards.getState().update(first.id, { title: 'Still waiting, but calmer' });
    b.cards.getState().remove(second.id);
    b.calls.getState().put(aCall('from-b'));
    await settle(b);

    await comeBack(a);
    const onA = a.cards.getState().reflections;
    expect(onA.find((r) => r.id === first.id)?.title).toBe('Still waiting, but calmer');
    expect(onA.some((r) => r.id === second.id)).toBe(false);
    expect(a.calls.getState().calls.map((c) => c.id)).toEqual(['from-b']);
  });

  test('a reminder set on one phone stays set there when the card changes elsewhere', async () => {
    const [card] = sampleReflections();
    const reminder = { at: '2026-12-30T10:00:00.000Z', notificationId: 'n-a' };
    const a = phone([{ ...card, reminder }]);
    const recoveryKey = await turnOn(a);
    const b = phone();
    b.loaded();
    b.sync.start(UID);
    await settle(b);
    await b.sync.restore(recoveryKey);
    await settle(b);
    // The other phone has the reminder's time, but none of this phone's notifications.
    expect(b.cards.getState().reflections[0].reminder).toEqual({
      ...reminder,
      notificationId: null,
    });

    b.cards.getState().update(card.id, { resolved: true });
    await settle(b);
    await comeBack(a);
    expect(a.cards.getState().reflections[0]).toMatchObject({ resolved: true, reminder });
    expect(a.cancelRevisit).not.toHaveBeenCalled();

    b.cards.getState().setReminder(card.id, null);
    await settle(b);
    await comeBack(a);
    expect(a.cards.getState().reflections[0].reminder).toBeNull();
    expect(a.cancelRevisit).toHaveBeenCalledWith('n-a');
  });

  test('a call still going isn’t sent until it ends', async () => {
    const a = phone();
    await turnOn(a);
    a.calls.getState().begin(aCall('live', false));
    await settle(a);
    expect(Object.keys((await server()).items)).toHaveLength(0);
    a.calls.getState().update('live', { endedAt: '2026-12-20T19:30:00.000Z' });
    await settle(a);
    expect(Object.keys((await server()).items)).toHaveLength(1);
  });

  test('logging out clears the phone without deleting anything from the account', async () => {
    const cards = sampleReflections();
    const a = phone(cards);
    await turnOn(a);
    await a.sync.forgetThisPhone();
    a.cards.getState().clear();
    await settle(a);
    const { items } = await server();
    expect(Object.values(items).every((item) => item.data !== null)).toBe(true);
    expect(Object.keys(items)).toHaveLength(cards.length);
    expect(a.kept.size).toBe(0);
    expect(a.ledger()).toBeNull();
  });

  test('nothing is compared until the phone’s saved history has been read', async () => {
    const a = phone(sampleReflections());
    a.sync.start(UID);
    await settle(a);
    expect(a.sync.status()).toBe('checking');
    a.loaded();
    await settle(a);
    expect(a.sync.status()).toBe('off');
  });

  test('starting over on a new phone leaves the others needing the new key, with their own copy', async () => {
    const cards = sampleReflections();
    const a = phone(cards);
    await turnOn(a);
    const b = phone([cards[0]]);
    b.loaded();
    b.sync.start(UID);
    await settle(b);
    await b.sync.prepare();
    expect(await b.sync.confirm()).toBe('on');
    await settle(b);
    // Only what B had is on the account now, under the new key.
    expect(Object.keys((await server()).items)).toHaveLength(1);

    await comeBack(a);
    expect(a.sync.status()).toBe('needs-key');
    expect(a.cards.getState().reflections).toHaveLength(cards.length);
  });

  test('turning it off removes it from the account and keeps every phone’s copy', async () => {
    const cards = sampleReflections();
    const a = phone(cards);
    const recoveryKey = await turnOn(a);
    const b = phone();
    b.loaded();
    b.sync.start(UID);
    await settle(b);
    await b.sync.restore(recoveryKey);
    await settle(b);

    await a.sync.wipe();
    // Nothing is left with the account, not even an empty entry.
    expect(await AsyncStorage.getItem(`ngm.demo-history.${UID}`)).toBeNull();
    expect(a.sync.status()).toBe('off');
    expect(a.cards.getState().reflections).toHaveLength(cards.length);

    b.cards.getState().update(cards[0].id, { resolved: true });
    await settle(b);
    expect(b.sync.status()).toBe('off');
    expect(b.cards.getState().reflections).toHaveLength(cards.length);
    expect(Object.keys((await server()).items)).toHaveLength(0);
  });

  test('a second phone can’t turn it on over the first one’s key', async () => {
    const a = phone();
    const b = phone();
    b.loaded();
    b.sync.start(UID);
    await settle(b);
    await turnOn(a);
    await b.sync.prepare();
    expect(await b.sync.confirm()).toBe('taken');
    await settle(b);
    expect(b.sync.status()).toBe('needs-key');
  });
});

describe('settings on every device', () => {
  function setup(preferences: AuthUser['preferences']) {
    const store = createStore<PreferencesState>()((set) => ({
      ...DEFAULT_PREFERENCES,
      setRevisitReminders: (revisitReminders) => set({ revisitReminders }),
      setCallVoice: (callVoice) => set({ callVoice }),
      setSounds: (sounds) => set({ sounds }),
      setPauseAnimal: (pauseAnimal) => set({ pauseAnimal }),
      setEveningCall: (eveningCall) => set({ eveningCall }),
      reset: () => set(DEFAULT_PREFERENCES),
    }));
    const save = jest.fn(async () => {});
    const account: AccountRecord = { save, clearSetup: jest.fn(async () => {}) };
    const user: AuthUser = {
      id: 'u1',
      email: 'sam@example.com',
      adultConfirmedAt: null,
      ageBlockedAt: null,
      setup: null,
      preferences,
      newAccount: false,
    };
    let signedIn: AuthUser | null = user;
    const sync = createPreferenceSync({ store, account, user: () => signedIn });
    return { store, save, sync, user, signOut: () => (signedIn = null) };
  }

  test('signing in takes the account’s settings, without sending them back', () => {
    const { store, save, sync, user } = setup({
      revisitReminders: false,
      callVoice: { gender: 'male', style: 'calm' },
      sounds: false,
      pauseAnimal: 'fox',
    });
    store.getState().setEveningCall({ hour: 20, minute: 0 });
    sync.adopt(user);
    expect(store.getState()).toMatchObject({
      revisitReminders: false,
      callVoice: { gender: 'male', style: 'calm' },
      sounds: false,
      pauseAnimal: 'fox',
      // The evening call is this phone's own.
      eveningCall: { hour: 20, minute: 0 },
    });
    expect(save).not.toHaveBeenCalled();
  });

  test('a change on the phone goes to the account; the evening call doesn’t', () => {
    const { store, save, sync, user } = setup(null);
    sync.adopt(user);
    expect(save).not.toHaveBeenCalled();
    store.getState().setPauseAnimal('panda');
    expect(save).toHaveBeenLastCalledWith({
      preferences: { revisitReminders: true, callVoice: null, sounds: true, pauseAnimal: 'panda' },
    });
    save.mockClear();
    store.getState().setEveningCall({ hour: 19, minute: 30 });
    expect(save).not.toHaveBeenCalled();
  });

  test('clearing the phone after signing out, or deleting everything, sends nothing', () => {
    const { store, save, sync, user, signOut } = setup(null);
    sync.adopt(user);
    store.getState().setSounds(false);
    save.mockClear();
    sync.cleared();
    store.getState().reset();
    expect(save).not.toHaveBeenCalled();
    store.getState().setSounds(false);
    save.mockClear();
    signOut();
    sync.forget();
    store.getState().reset();
    expect(save).not.toHaveBeenCalled();
  });

  test('settings out of shape read as the defaults', () => {
    expect(
      syncedPreferencesOf({ sounds: 'loud', pauseAnimal: 'dragon', callVoice: { gender: 'x' } }),
    ).toEqual({ revisitReminders: true, callVoice: null, sounds: true, pauseAnimal: 'cat' });
    expect(syncedPreferencesOf(null)).toBeNull();
  });
});

import AsyncStorage from '@react-native-async-storage/async-storage';

import type { AccountKey, HistoryRemote } from '@/application/ports/history-sync';

/**
 * The demo's stand-in for the account's history, while no backend is configured: kept in this
 * phone's storage under the demo account, already sealed, so the whole flow can be tried. Like
 * the rest of the demo, nothing leaves the phone.
 */

type Stored = {
  key: AccountKey | null;
  items: Record<string, { data: string | null; at: number }>;
  clock: number;
};

let account: () => string | null = () => null;

/** Which demo account is signed in; set by the composition root. */
export function demoHistoryFor(user: () => string | null) {
  account = user;
}

const nameFor = () => {
  const id = account();
  if (!id) {
    throw new Error('not signed in');
  }
  return `ngm.demo-history.${id}`;
};

async function read(): Promise<Stored> {
  const saved = await AsyncStorage.getItem(nameFor());
  return saved ? (JSON.parse(saved) as Stored) : { key: null, items: {}, clock: 0 };
}

let writing: Promise<unknown> = Promise.resolve();

/** One change at a time, as a server would. */
function change<T>(update: (stored: Stored) => T): Promise<T> {
  const done = writing.then(async () => {
    const stored = await read();
    const result = update(stored);
    await AsyncStorage.setItem(nameFor(), JSON.stringify(stored));
    return result;
  });
  writing = done.catch(() => {});
  return done;
}

export const demoHistoryRemote: HistoryRemote = {
  readKey: async () => (await read()).key,
  writeKey: (key, replacing) =>
    change((stored) => {
      if ((stored.key?.keyId ?? null) !== replacing) {
        return false;
      }
      stored.key = key;
      return true;
    }),
  async changes(cursor) {
    const since = Number(cursor ?? 0);
    const { items, clock } = await read();
    return {
      items: Object.entries(items)
        .filter(([, item]) => item.at > since)
        .sort(([, a], [, b]) => a.at - b.at)
        .map(([name, item]) => ({ name, data: item.data })),
      cursor: String(clock),
    };
  },
  write: (items) =>
    change((stored) => {
      for (const { name, data } of items) {
        stored.clock += 1;
        stored.items[name] = { data, at: stored.clock };
      }
    }),
  // Gone altogether, as the account's documents are, so deleting an account leaves nothing here.
  wipe: () => {
    const done = writing.then(() => AsyncStorage.removeItem(nameFor()));
    writing = done.catch(() => {});
    return done;
  },
};

import AsyncStorage from '@react-native-async-storage/async-storage';

import { createQueues } from '@/infrastructure/storage/in-order';

/**
 * The browser's version of the encrypted storage: every value is sealed with AES-256-GCM before it
 * is written, and kept with its key in this site's IndexedDB.
 *
 * The key is made in this browser and can't be exported: the page can ask the browser to use it,
 * but no script can read it or send it anywhere. It never leaves this browser, so clearing the
 * site's data clears the key and everything sealed with it together. It isn't protection from code
 * running inside the page, or from someone who controls the computer's own user account.
 *
 * Before this, values were plain text in localStorage under the same names. The first read of each
 * one moves it: seal, write, read back and compare, and only then remove the plain copy. Every
 * write here also removes the plain copy, so if one is there it is always the newest, such as from
 * a tab still open on the older version.
 *
 * Nothing is ever written as plain text. If the browser refuses IndexedDB or encryption, writes
 * fail, and a plain copy from before can still be read.
 */

const DATABASE = 'ngm.encrypted';
const KEYS = 'keys';
const VALUES = 'values';
const KEY_NAME = 'storage-key.v1';

type Sealed = { iv: Uint8Array<ArrayBuffer>; data: ArrayBuffer };

const encoder = new TextEncoder();
const decoder = new TextDecoder();

let databasePromise: Promise<IDBDatabase> | null = null;
let keyPromise: Promise<CryptoKey> | null = null;

function forget() {
  databasePromise = null;
  keyPromise = null;
}

function openDatabase(): Promise<IDBDatabase> {
  databasePromise ??= new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open(DATABASE, 1);
    request.onupgradeneeded = () => {
      request.result.createObjectStore(KEYS);
      request.result.createObjectStore(VALUES);
    };
    request.onsuccess = () => {
      const database = request.result;
      // Another tab is deleting the database, or the browser closed it: open it again next time.
      database.onversionchange = () => {
        database.close();
        forget();
      };
      database.onclose = forget;
      resolve(database);
    };
    request.onerror = () => reject(request.error);
  }).catch((error: unknown) => {
    forget();
    throw error;
  });
  return databasePromise;
}

/** Runs one request, and answers only once its transaction is safely finished. */
async function run<T>(
  store: string,
  mode: IDBTransactionMode,
  ask: (store: IDBObjectStore) => IDBRequest<T>,
): Promise<T> {
  const database = await openDatabase();
  try {
    return await new Promise<T>((resolve, reject) => {
      const transaction = database.transaction(store, mode, { durability: 'strict' });
      const request = ask(transaction.objectStore(store));
      transaction.oncomplete = () => resolve(request.result);
      transaction.onabort = () => reject(transaction.error);
    });
  } catch (error) {
    // The connection itself may be what failed, as Safari's can, so the next try opens a new one.
    databasePromise = null;
    throw error;
  }
}

/**
 * Tries a read again if storage is briefly unavailable. Giving up at once would open the app as if
 * nothing were saved, and the next save would then replace what is there.
 */
async function patiently<T>(task: () => Promise<T>): Promise<T> {
  for (let attempt = 1; ; attempt += 1) {
    try {
      return await task();
    } catch (error) {
      if (attempt === 5) {
        throw error;
      }
      await new Promise((resolve) => setTimeout(resolve, 150 * attempt));
    }
  }
}

const readKey = () => run<CryptoKey | undefined>(KEYS, 'readonly', (store) => store.get(KEY_NAME));

async function loadOrCreateKey(): Promise<CryptoKey> {
  const stored = await readKey();
  if (stored) {
    return stored;
  }
  const made = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, false, [
    'encrypt',
    'decrypt',
  ]);
  try {
    // `add` refuses to replace a key, so two tabs opened together end up sharing the first one.
    await run(KEYS, 'readwrite', (store) => store.add(made, KEY_NAME));
    return made;
  } catch (error) {
    const theirs = await readKey();
    if (theirs) {
      return theirs;
    }
    throw error;
  }
}

function getKey(): Promise<CryptoKey> {
  keyPromise ??= loadOrCreateKey().catch((error: unknown) => {
    keyPromise = null;
    throw error;
  });
  return keyPromise;
}

/** The value's name is sealed in with it, so one value can't be passed off as another. */
const cipher = (name: string, iv: Uint8Array<ArrayBuffer>) => ({
  name: 'AES-GCM',
  iv,
  additionalData: encoder.encode(name),
});

async function write(name: string, value: string): Promise<void> {
  const key = await getKey();
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const data = await crypto.subtle.encrypt(cipher(name, iv), key, encoder.encode(value));
  const sealed: Sealed = { iv, data };
  await run(VALUES, 'readwrite', (store) => store.put(sealed, name));
}

async function read(name: string): Promise<string | null> {
  const sealed = await run<Sealed | undefined>(VALUES, 'readonly', (store) => store.get(name));
  if (!sealed) {
    return null;
  }
  // Outside the try: failing to reach the key says nothing about the value.
  const key = await getKey();
  try {
    return decoder.decode(await crypto.subtle.decrypt(cipher(name, sealed.iv), key, sealed.data));
  } catch {
    // Damaged, or sealed with a key that's gone, so nothing can open it.
    return null;
  }
}

const storage = {
  async getItem(name: string): Promise<string | null> {
    const plain = await AsyncStorage.getItem(name);
    if (plain === null) {
      return patiently(() => read(name));
    }
    try {
      await write(name, plain);
      if ((await read(name)) === plain) {
        await AsyncStorage.removeItem(name);
      }
    } catch {
      // It couldn't be moved, so it stays where it is and the next launch tries again.
    }
    return plain;
  },

  async setItem(name: string, value: string): Promise<void> {
    await write(name, value);
    await AsyncStorage.removeItem(name);
  },

  async removeItem(name: string): Promise<void> {
    // The plain copy goes first, so it's gone even if the database can't be reached.
    await AsyncStorage.removeItem(name);
    await run(VALUES, 'readwrite', (store) => store.delete(name));
  },
};

const inOrder = createQueues();

export const encryptedStorage = {
  getItem: (name: string) => inOrder(name, () => storage.getItem(name)),
  setItem: (name: string, value: string) => inOrder(name, () => storage.setItem(name, value)),
  removeItem: (name: string) => inOrder(name, () => storage.removeItem(name)),
};

import type AsyncStorage from '@react-native-async-storage/async-storage';
import { IDBFactory, IDBObjectStore } from 'fake-indexeddb';
import { webcrypto } from 'node:crypto';

type WebStorage = typeof import('@/infrastructure/storage/encrypted-storage.web');

/** What localStorage holds, shared by every tab and kept from one visit to the next. */
const mockPlain = new Map<string, string>();
jest.mock('@react-native-async-storage/async-storage', () => ({
  __esModule: true,
  default: {
    getItem: jest.fn(async (name: string) => mockPlain.get(name) ?? null),
    setItem: jest.fn(async (name: string, value: string) => void mockPlain.set(name, value)),
    removeItem: jest.fn(async (name: string) => void mockPlain.delete(name)),
  } satisfies Partial<typeof AsyncStorage>,
}));

/** Opens the app in a new tab, or again after a reload: nothing is left in memory. */
function openTab() {
  let module!: WebStorage;
  jest.isolateModules(() => {
    module = require('@/infrastructure/storage/encrypted-storage.web');
  });
  return module.encryptedStorage;
}

function records(store: 'keys' | 'values'): Promise<unknown[]> {
  return new Promise((resolve, reject) => {
    const opening = indexedDB.open('ngm.encrypted', 1);
    opening.onerror = () => reject(opening.error);
    opening.onsuccess = () => {
      const all = opening.result.transaction(store).objectStore(store).getAll();
      all.onsuccess = () => {
        opening.result.close();
        resolve(all.result);
      };
    };
  });
}

type SealedRecord = { iv: Uint8Array; data: ArrayBuffer };
const bytesOf = (record: unknown) => Buffer.from((record as SealedRecord).data).toString('latin1');

const cards = JSON.stringify({
  state: { reflections: [{ title: 'Maya went quiet' }] },
  version: 3,
});

const original = {
  indexedDB: globalThis.indexedDB,
  crypto: globalThis.crypto,
  structuredClone: globalThis.structuredClone,
};
const define = (name: keyof typeof original, value: unknown) =>
  Object.defineProperty(globalThis, name, { value, configurable: true, writable: true });

beforeEach(() => {
  mockPlain.clear();
  define('indexedDB', new IDBFactory());
  define('crypto', webcrypto);
  // Browsers store a key as it is; Jest's own copy of structuredClone turns it into a bare object.
  define('structuredClone', (value: unknown) =>
    String(value) === '[object CryptoKey]' ? value : original.structuredClone(value),
  );
});

afterEach(() => jest.restoreAllMocks());

afterAll(() => {
  define('indexedDB', original.indexedDB);
  define('crypto', original.crypto);
  define('structuredClone', original.structuredClone);
});

describe('encrypted storage in a browser', () => {
  test('keeps nothing readable, and opens it again after a reload', async () => {
    await openTab().setItem('ngm.reflections', cards);

    expect(mockPlain.size).toBe(0);
    const [saved] = await records('values');
    expect(bytesOf(saved)).not.toContain('Maya');
    expect(await openTab().getItem('ngm.reflections')).toBe(cards);
  });

  test('the key is AES-256-GCM and can’t be exported', async () => {
    await openTab().setItem('a', '1');
    const keys = (await records('keys')) as CryptoKey[];
    expect(keys).toHaveLength(1);
    expect(keys[0].algorithm).toEqual({ name: 'AES-GCM', length: 256 });
    expect(keys[0].extractable).toBe(false);
    await expect(webcrypto.subtle.exportKey('raw', keys[0])).rejects.toThrow();
  });

  test('the same words are never sealed the same way twice', async () => {
    const storage = openTab();
    await storage.setItem('a', cards);
    const [first] = await records('values');
    await storage.setItem('a', cards);
    const [second] = await records('values');
    expect(bytesOf(first)).not.toBe(bytesOf(second));
    expect((first as SealedRecord).iv).toHaveLength(12);
  });

  test('two tabs opened together share one key', async () => {
    const [one, two] = [openTab(), openTab()];
    await Promise.all([one.setItem('a', '1'), two.setItem('b', '2')]);
    expect(await records('keys')).toHaveLength(1);
    expect(await one.getItem('b')).toBe('2');
    expect(await two.getItem('a')).toBe('1');
    expect(await openTab().getItem('a')).toBe('1');
  });

  test('something altered, or put under another name, isn’t accepted', async () => {
    const storage = openTab();
    await storage.setItem('a', cards);
    const [saved] = (await records('values')) as SealedRecord[];
    const put = (name: string, record: SealedRecord) =>
      new Promise<void>((resolve) => {
        const opening = indexedDB.open('ngm.encrypted', 1);
        opening.onsuccess = () => {
          const change = opening.result.transaction('values', 'readwrite');
          change.objectStore('values').put(record, name);
          change.oncomplete = () => {
            opening.result.close();
            resolve();
          };
        };
      });
    await put('b', saved);
    expect(await storage.getItem('b')).toBeNull();

    const altered = new Uint8Array(saved.data.slice(0));
    altered[0] ^= 1;
    await put('a', { iv: saved.iv, data: altered.buffer });
    expect(await storage.getItem('a')).toBeNull();
  });

  test('the last write wins, and a delete after a write always wins', async () => {
    const storage = openTab();
    await Promise.all(Array.from({ length: 20 }, (_, index) => storage.setItem('a', `v${index}`)));
    expect(await storage.getItem('a')).toBe('v19');
    await Promise.all([storage.setItem('a', 'old'), storage.removeItem('a')]);
    expect(await storage.getItem('a')).toBeNull();
    expect(await records('values')).toHaveLength(0);
  });
});

describe('what was saved before encryption', () => {
  test('is moved over on the first read, whole, and the plain copy is removed', async () => {
    const long = JSON.stringify({ text: 'मुझे बुरा लगा 😔 '.repeat(20_000) });
    mockPlain.set('ngm.reflections', cards).set('ngm.calls', long);
    const storage = openTab();
    expect(await storage.getItem('ngm.reflections')).toBe(cards);
    expect(await storage.getItem('ngm.calls')).toBe(long);

    expect(mockPlain.size).toBe(0);
    const reloaded = openTab();
    expect(await reloaded.getItem('ngm.reflections')).toBe(cards);
    expect(await reloaded.getItem('ngm.calls')).toBe(long);
  });

  test('stays put and readable when it can’t be moved, and moves next time', async () => {
    mockPlain.set('ngm.reflections', cards);
    jest.spyOn(IDBObjectStore.prototype, 'put').mockImplementation(() => {
      throw new DOMException('full', 'QuotaExceededError');
    });
    expect(await openTab().getItem('ngm.reflections')).toBe(cards);
    expect(mockPlain.get('ngm.reflections')).toBe(cards);

    jest.restoreAllMocks();
    expect(await openTab().getItem('ngm.reflections')).toBe(cards);
    expect(mockPlain.size).toBe(0);
    expect(await openTab().getItem('ngm.reflections')).toBe(cards);
  });

  test('is kept if what was written doesn’t read back the same', async () => {
    mockPlain.set('ngm.reflections', cards);
    jest.spyOn(webcrypto.subtle, 'decrypt').mockRejectedValue(new Error('damaged'));
    expect(await openTab().getItem('ngm.reflections')).toBe(cards);
    expect(mockPlain.get('ngm.reflections')).toBe(cards);
  });

  test('a tab still on the older version doesn’t lose what it saves', async () => {
    await openTab().setItem('ngm.reflections', 'before');
    mockPlain.set('ngm.reflections', 'newer, from the old tab');
    expect(await openTab().getItem('ngm.reflections')).toBe('newer, from the old tab');
    expect(await openTab().getItem('ngm.reflections')).toBe('newer, from the old tab');
    expect(mockPlain.size).toBe(0);
  });

  test('deleting removes the plain copy too', async () => {
    mockPlain.set('ngm.reflections', cards);
    await openTab().removeItem('ngm.reflections');
    expect(mockPlain.size).toBe(0);
    expect(await openTab().getItem('ngm.reflections')).toBeNull();

    mockPlain.set('ngm.calls', cards);
    await openTab().setItem('ngm.calls', '[]');
    expect(mockPlain.size).toBe(0);
  });
});

test('storage that fails for a moment never costs the person what they saved', async () => {
  await openTab().setItem('ngm.reflections', cards);
  jest.spyOn(IDBObjectStore.prototype, 'get').mockImplementationOnce(() => {
    throw new DOMException('Connection to Indexed Database server lost', 'UnknownError');
  });
  expect(await openTab().getItem('ngm.reflections')).toBe(cards);
});

test('without IndexedDB nothing is written in plain text, and older data can still be read', async () => {
  mockPlain.set('ngm.reflections', cards);
  define('indexedDB', {
    open: () => {
      throw new DOMException('blocked', 'SecurityError');
    },
  });
  const storage = openTab();
  expect(await storage.getItem('ngm.reflections')).toBe(cards);
  await expect(storage.setItem('ngm.calls', 'secret')).rejects.toThrow();
  await expect(storage.getItem('ngm.calls')).rejects.toThrow();
  expect([...mockPlain.keys()]).toEqual(['ngm.reflections']);
});

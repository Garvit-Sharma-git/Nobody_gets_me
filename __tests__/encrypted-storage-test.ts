import type AsyncStorage from '@react-native-async-storage/async-storage';

type EncryptedStorageModule = typeof import('@/infrastructure/storage/encrypted-storage');

const mockSecureStore = new Map<string, string>();
/** How many more reads the keystore refuses. */
const mockKeystore = { failures: 0 };

jest.mock('expo-secure-store', () => ({
  getItemAsync: jest.fn(async (key: string) => {
    if (mockKeystore.failures > 0) {
      mockKeystore.failures -= 1;
      throw new Error('keystore busy');
    }
    return mockSecureStore.get(key) ?? null;
  }),
  setItemAsync: jest.fn(async (key: string, value: string) => {
    mockSecureStore.set(key, value);
  }),
}));

// expo-crypto's AES functions are native, so this mock reproduces them with Node's AES-256-GCM.
jest.mock('expo-crypto', () => {
  const nodeCrypto = require('node:crypto');

  class AESEncryptionKey {
    raw: Buffer;
    constructor(raw: Buffer) {
      this.raw = raw;
    }
    static async generate() {
      return new AESEncryptionKey(nodeCrypto.randomBytes(32));
    }
    static async import(encoded: string, encoding: BufferEncoding) {
      return new AESEncryptionKey(Buffer.from(encoded, encoding));
    }
    async encoded(encoding: BufferEncoding) {
      return this.raw.toString(encoding);
    }
  }

  class AESSealedData {
    bytes: Buffer;
    constructor(bytes: Buffer) {
      this.bytes = bytes;
    }
    static fromCombined(combined: string) {
      return new AESSealedData(Buffer.from(combined, 'base64'));
    }
    async combined(encoding: BufferEncoding) {
      return this.bytes.toString(encoding);
    }
  }

  return {
    AESEncryptionKey,
    AESSealedData,
    aesEncryptAsync: async (plaintext: Uint8Array, key: AESEncryptionKey) => {
      const iv = nodeCrypto.randomBytes(12);
      const cipher = nodeCrypto.createCipheriv('aes-256-gcm', key.raw, iv);
      const ciphertext = Buffer.concat([cipher.update(plaintext), cipher.final()]);
      return new AESSealedData(Buffer.concat([iv, ciphertext, cipher.getAuthTag()]));
    },
    aesDecryptAsync: async (sealed: AESSealedData, key: AESEncryptionKey) => {
      const { bytes } = sealed;
      const decipher = nodeCrypto.createDecipheriv('aes-256-gcm', key.raw, bytes.subarray(0, 12));
      decipher.setAuthTag(bytes.subarray(bytes.length - 16));
      const ciphertext = bytes.subarray(12, bytes.length - 16);
      return new Uint8Array(Buffer.concat([decipher.update(ciphertext), decipher.final()]));
    },
  };
});

/** Loads fresh copies of the module and AsyncStorage, as on a new app launch. */
function launchApp() {
  let storage!: EncryptedStorageModule;
  let asyncStorage!: typeof AsyncStorage;
  jest.isolateModules(() => {
    storage = require('@/infrastructure/storage/encrypted-storage');
    // The jest mock is a CommonJS module, so it has no `default` export when required directly.
    asyncStorage = require('@react-native-async-storage/async-storage');
  });
  return { encryptedStorage: storage.encryptedStorage, asyncStorage };
}

const session = JSON.stringify({
  access_token: 'secret-access-token',
  refresh_token: 'secret-refresh-token',
});

beforeEach(() => {
  mockSecureStore.clear();
});

describe('encryptedStorage', () => {
  test('never writes the plain value to AsyncStorage', async () => {
    const { encryptedStorage, asyncStorage } = launchApp();
    await encryptedStorage.setItem('session', session);

    const raw = await asyncStorage.getItem('session');
    expect(raw).not.toBeNull();
    expect(raw).not.toContain('secret-refresh-token');
    expect(await encryptedStorage.getItem('session')).toBe(session);
  });

  test('round-trips text in any language', async () => {
    const { encryptedStorage } = launchApp();
    const value = 'मुझे बुरा लगा, I felt left out 😔';
    await encryptedStorage.setItem('note', value);
    expect(await encryptedStorage.getItem('note')).toBe(value);
  });

  test('creates one key even when the first writes run in parallel', async () => {
    const { encryptedStorage } = launchApp();
    await Promise.all([encryptedStorage.setItem('a', '1'), encryptedStorage.setItem('b', '2')]);

    expect(mockSecureStore.size).toBe(1);
    expect(await encryptedStorage.getItem('a')).toBe('1');
    expect(await encryptedStorage.getItem('b')).toBe('2');
  });

  test('signs the user out when a value was sealed with a different key', async () => {
    const firstInstall = launchApp();
    await firstInstall.encryptedStorage.setItem('session', session);
    const backedUp = await firstInstall.asyncStorage.getItem('session');

    // A reinstall: the keystore is empty but AsyncStorage was restored from a backup.
    mockSecureStore.clear();
    const reinstall = launchApp();
    await reinstall.asyncStorage.setItem('session', backedUp!);

    expect(await reinstall.encryptedStorage.getItem('session')).toBeNull();
    expect(await reinstall.asyncStorage.getItem('session')).toBeNull();
  });

  test('a keystore that fails for a moment never costs the person what they saved', async () => {
    const before = launchApp();
    await before.encryptedStorage.setItem('cards', 'mine');
    const stored = await before.asyncStorage.getItem('cards');
    const again = launchApp();
    await again.asyncStorage.setItem('cards', stored!);
    mockKeystore.failures = 1;
    expect(await again.encryptedStorage.getItem('cards')).toBe('mine');

    // Even when it stays unreadable, the sealed value is left for the next launch.
    const later = launchApp();
    await later.asyncStorage.setItem('cards', stored!);
    mockKeystore.failures = 99;
    await expect(later.encryptedStorage.getItem('cards')).rejects.toThrow('keystore busy');
    mockKeystore.failures = 0;
    expect(await later.asyncStorage.getItem('cards')).toBe(stored);
  });

  test('a delete asked for after a write always wins', async () => {
    const { encryptedStorage, asyncStorage } = launchApp();
    const writing = encryptedStorage.setItem('cards', 'old');
    await Promise.all([writing, encryptedStorage.removeItem('cards')]);
    expect(await asyncStorage.getItem('cards')).toBeNull();

    await Promise.all(
      Array.from({ length: 20 }, (_, index) => encryptedStorage.setItem('cards', `v${index}`)),
    );
    expect(await encryptedStorage.getItem('cards')).toBe('v19');
  });

  test('removeItem deletes the stored value', async () => {
    const { encryptedStorage, asyncStorage } = launchApp();
    await encryptedStorage.setItem('session', session);
    await encryptedStorage.removeItem('session');

    expect(await asyncStorage.getItem('session')).toBeNull();
    expect(await encryptedStorage.getItem('session')).toBeNull();
  });
});

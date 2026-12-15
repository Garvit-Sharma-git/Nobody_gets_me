// Reanimated runs animations on the JS thread in tests: https://docs.swmansion.com/react-native-reanimated/docs/guides/testing/
require('react-native-reanimated').setUpTests();

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

jest.mock(
  'react-native-safe-area-context',
  () => require('react-native-safe-area-context/jest/mock').default,
);

// Native modules behind encrypted storage, reproduced in memory and with Node's crypto.
const mockKeystore = new Map<string, string>();
jest.mock('expo-secure-store', () => ({
  getItemAsync: jest.fn(async (key: string) => mockKeystore.get(key) ?? null),
  setItemAsync: jest.fn(async (key: string, value: string) => {
    mockKeystore.set(key, value);
  }),
  deleteItemAsync: jest.fn(async (key: string) => {
    mockKeystore.delete(key);
  }),
}));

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
    CryptoDigestAlgorithm: { SHA256: 'SHA-256' },
    digestStringAsync: async (_algorithm: string, data: string) =>
      nodeCrypto.createHash('sha256').update(data).digest('hex'),
    randomUUID: () => nodeCrypto.randomUUID(),
    aesDecryptAsync: async (sealed: AESSealedData, key: AESEncryptionKey) => {
      const { bytes } = sealed;
      const decipher = nodeCrypto.createDecipheriv('aes-256-gcm', key.raw, bytes.subarray(0, 12));
      decipher.setAuthTag(bytes.subarray(bytes.length - 16));
      const ciphertext = bytes.subarray(12, bytes.length - 16);
      return new Uint8Array(Buffer.concat([decipher.update(ciphertext), decipher.final()]));
    },
  };
});

jest.mock('expo-clipboard', () => ({
  hasStringAsync: jest.fn(async () => false),
  getStringAsync: jest.fn(async () => ''),
  setStringAsync: jest.fn(async () => true),
}));

// Revisit reminders: permission is granted and scheduled ids are handed back.
jest.mock('expo-notifications', () => ({
  AndroidImportance: { DEFAULT: 3 },
  SchedulableTriggerInputTypes: { DATE: 'date' },
  setNotificationHandler: jest.fn(),
  setNotificationChannelAsync: jest.fn(async () => null),
  getPermissionsAsync: jest.fn(async () => ({ granted: true })),
  requestPermissionsAsync: jest.fn(async () => ({ granted: true })),
  scheduleNotificationAsync: jest.fn(async () => 'notification-1'),
  cancelScheduledNotificationAsync: jest.fn(async () => undefined),
  getLastNotificationResponse: jest.fn(() => null),
  addNotificationResponseReceivedListener: jest.fn(() => ({ remove: jest.fn() })),
}));

// Device unlock: no fingerprint or face on the test "phone", so the PIN is the only way in.
jest.mock('expo-local-authentication', () => ({
  hasHardwareAsync: jest.fn(async () => false),
  isEnrolledAsync: jest.fn(async () => false),
  authenticateAsync: jest.fn(async () => ({ success: false, error: 'not_available' })),
}));

// The test "phone" is set to the United States, so US helplines show.
jest.mock('expo-localization', () => ({
  getLocales: jest.fn(() => [{ languageTag: 'en-US', languageCode: 'en', regionCode: 'US' }]),
}));

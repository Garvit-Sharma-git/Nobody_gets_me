// Reanimated runs animations on the JS thread in tests: https://docs.swmansion.com/react-native-reanimated/docs/guides/testing/
require('react-native-reanimated').setUpTests();

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

jest.mock(
  'react-native-safe-area-context',
  () => require('react-native-safe-area-context/jest/mock').default,
);

// Native modules behind encrypted storage and the history's keys, reproduced in memory and with
// Node's crypto.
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
    static async import(encoded: string | Uint8Array, encoding?: BufferEncoding) {
      return new AESEncryptionKey(
        typeof encoded === 'string' ? Buffer.from(encoded, encoding) : Buffer.from(encoded),
      );
    }
    async encoded(encoding: BufferEncoding) {
      return this.raw.toString(encoding);
    }
  }
  const aad = (options?: { additionalData?: Uint8Array }) =>
    options?.additionalData ? Buffer.from(options.additionalData) : null;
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
    aesEncryptAsync: async (
      plaintext: Uint8Array,
      key: AESEncryptionKey,
      options?: { additionalData?: Uint8Array },
    ) => {
      const iv = nodeCrypto.randomBytes(12);
      const cipher = nodeCrypto.createCipheriv('aes-256-gcm', key.raw, iv);
      const data = aad(options);
      if (data) {
        cipher.setAAD(data);
      }
      const ciphertext = Buffer.concat([cipher.update(plaintext), cipher.final()]);
      return new AESSealedData(Buffer.concat([iv, ciphertext, cipher.getAuthTag()]));
    },
    CryptoDigestAlgorithm: { SHA256: 'SHA-256' },
    digestStringAsync: async (_algorithm: string, data: string) =>
      nodeCrypto.createHash('sha256').update(data).digest('hex'),
    digest: async (_algorithm: string, data: Uint8Array) => {
      const hash = nodeCrypto.createHash('sha256').update(data).digest();
      return hash.buffer.slice(hash.byteOffset, hash.byteOffset + hash.length);
    },
    getRandomBytes: (count: number) => new Uint8Array(nodeCrypto.randomBytes(count)),
    randomUUID: () => nodeCrypto.randomUUID(),
    aesDecryptAsync: async (
      sealed: AESSealedData,
      key: AESEncryptionKey,
      options?: { additionalData?: Uint8Array },
    ) => {
      const { bytes } = sealed;
      const decipher = nodeCrypto.createDecipheriv('aes-256-gcm', key.raw, bytes.subarray(0, 12));
      const data = aad(options);
      if (data) {
        decipher.setAAD(data);
      }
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
  SchedulableTriggerInputTypes: { DATE: 'date', DAILY: 'daily' },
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

// The guide's voice: a female, a male and an unnamed English voice, and each line "finishes"
// straight away.
jest.mock('expo-speech', () => ({
  VoiceQuality: { Default: 'Default', Enhanced: 'Enhanced' },
  getAvailableVoicesAsync: jest.fn(async () => [
    { identifier: 'en-gb-1', name: 'Daniel', language: 'en-GB', quality: 'Default' },
    { identifier: 'en-us-2', name: 'Two', language: 'en-US', quality: 'Default' },
    { identifier: 'en-us-1', name: 'Samantha', language: 'en-US', quality: 'Enhanced' },
  ]),
  speak: jest.fn((_text: string, options?: { onDone?: () => void }) => {
    setTimeout(() => options?.onDone?.(), 0);
  }),
  stop: jest.fn(async () => undefined),
  isSpeakingAsync: jest.fn(async () => false),
}));

// The phone's speech recognizer. Tests speak through `__emit('result', …)`.
jest.mock('expo-speech-recognition', () => {
  const listeners = new Map<string, Set<(event: unknown) => void>>();
  const emit = (name: string, event: unknown = null) =>
    [...(listeners.get(name) ?? [])].forEach((listener) => listener(event));
  return {
    __emit: emit,
    ExpoSpeechRecognitionModule: {
      isRecognitionAvailable: jest.fn(() => true),
      supportsOnDeviceRecognition: jest.fn(() => true),
      requestPermissionsAsync: jest.fn(async () => ({ granted: true })),
      setCategoryIOS: jest.fn(),
      setAudioSessionActiveIOS: jest.fn(),
      start: jest.fn(() => emit('start')),
      stop: jest.fn(() => emit('end')),
      abort: jest.fn(() => emit('end')),
      addListener: jest.fn((name: string, listener: (event: unknown) => void) => {
        const set = listeners.get(name) ?? new Set();
        set.add(listener);
        listeners.set(name, set);
        return { remove: () => set.delete(listener) };
      }),
    },
  };
});

// The test "phone" is a development build, so the recognizer's native module is present.
(
  globalThis as { expo?: { modules?: Record<string, unknown> } }
).expo!.modules!.ExpoSpeechRecognition =
  jest.requireMock('expo-speech-recognition').ExpoSpeechRecognitionModule;

// Photos: the picker is closed without choosing, unless a test hands back a screenshot.
jest.mock('expo-image-picker', () => ({
  launchImageLibraryAsync: jest.fn(async () => ({ canceled: true, assets: null })),
}));

// The phone's text recognition. Tests choose what it "reads" with `extractTextFromImage`.
jest.mock('expo-text-extractor', () => ({
  isSupported: true,
  extractTextFromImage: jest.fn(async () => []),
}));
(globalThis as { expo?: { modules?: Record<string, unknown> } }).expo!.modules!.ExpoTextExtractor =
  jest.requireMock('expo-text-extractor');

// The app's cache, where the picker leaves its copy of a photo. Deleted files are listed.
jest.mock('expo-file-system', () => {
  const deleted: string[] = [];
  // Files the app writes itself, such as someone's copy of their data, by address.
  const written = new Map<string, string>();
  const join = (parts: (string | { uri: string })[]) =>
    parts.map((part) => (typeof part === 'string' ? part : part.uri.replace(/\/$/, ''))).join('/');
  class Directory {
    uri: string;
    constructor(...parts: (string | { uri: string })[]) {
      this.uri = join(parts);
    }
    get exists() {
      return [...written.keys()].some((uri) => uri.startsWith(`${this.uri}/`));
    }
    create() {}
    delete() {
      [...written.keys()]
        .filter((uri) => uri.startsWith(`${this.uri}/`))
        .forEach((uri) => written.delete(uri));
    }
  }
  class File {
    uri: string;
    constructor(...parts: (string | { uri: string })[]) {
      this.uri = join(parts);
    }
    create() {}
    write(contents: string) {
      written.set(this.uri, contents);
    }
    get exists() {
      return !deleted.includes(this.uri);
    }
    delete() {
      deleted.push(this.uri);
    }
  }
  return {
    File,
    Directory,
    Paths: { cache: { uri: 'file:///cache/' } },
    __deleted: deleted,
    __written: written,
  };
});

// The share sheet, closed straight away.
jest.mock('expo-sharing', () => ({
  isAvailableAsync: jest.fn(async () => true),
  shareAsync: jest.fn(async () => undefined),
}));

// The app's few soft sounds. Tests can see which player was asked to play.
jest.mock('expo-audio', () => ({
  setAudioModeAsync: jest.fn(async () => undefined),
  createAudioPlayer: jest.fn(() => ({
    play: jest.fn(),
    seekTo: jest.fn(async () => undefined),
  })),
}));
(globalThis as { expo?: { modules?: Record<string, unknown> } }).expo!.modules!.ExpoAudio =
  jest.requireMock('expo-audio');

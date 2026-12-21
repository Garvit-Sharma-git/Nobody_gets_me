import AsyncStorage from '@react-native-async-storage/async-storage';
import { AESEncryptionKey, AESSealedData, aesDecryptAsync, aesEncryptAsync } from 'expo-crypto';
import * as SecureStore from 'expo-secure-store';

/**
 * Key-value storage that encrypts every value at rest.
 *
 * Firebase Auth keeps the signed-in session, including the refresh token, in this storage.
 * AsyncStorage is plain text on disk and can be included in Android backups, so values are
 * sealed with AES-256-GCM before they are written. The key lives in the platform keystore
 * through expo-secure-store, whose config plugin excludes it from backups, so a restored
 * backup on another device cannot be decrypted.
 *
 * A value that fails to decrypt, for example because a reinstall wiped the key, is deleted
 * and reported as missing. The user is signed out instead of the app crashing. When the keystore
 * itself can't be read for a moment, nothing is deleted, because the value is still good.
 *
 * Native only: expo-secure-store has no web implementation.
 */

const KEY_ALIAS = 'ngm.storage-key.v1';

const encoder = new TextEncoder();
const decoder = new TextDecoder();

let keyPromise: Promise<AESEncryptionKey> | null = null;

/** Reads the keystore, trying again if it's briefly unavailable, such as right after a restart. */
async function readKey(): Promise<string | null> {
  for (let attempt = 1; ; attempt += 1) {
    try {
      return await SecureStore.getItemAsync(KEY_ALIAS);
    } catch (error) {
      if (attempt === 5) {
        throw error;
      }
      await new Promise((resolve) => setTimeout(resolve, 150 * attempt));
    }
  }
}

async function loadOrCreateKey(): Promise<AESEncryptionKey> {
  const stored = await readKey();
  if (stored) {
    return AESEncryptionKey.import(stored, 'base64');
  }
  const key = await AESEncryptionKey.generate();
  await SecureStore.setItemAsync(KEY_ALIAS, await key.encoded('base64'));
  return key;
}

function getKey(): Promise<AESEncryptionKey> {
  // Share one in-flight promise so concurrent first calls cannot create two different keys.
  keyPromise ??= loadOrCreateKey().catch((error: unknown) => {
    keyPromise = null;
    throw error;
  });
  return keyPromise;
}

/**
 * Reads and writes of one value run in the order they were asked for. Sealing takes a moment, so
 * without this an older write could land last, and bring back something just deleted.
 */
const queues = new Map<string, Promise<unknown>>();

function inOrder<T>(name: string, task: () => Promise<T>): Promise<T> {
  const run = (queues.get(name) ?? Promise.resolve()).then(task, task);
  queues.set(name, run);
  return run;
}

const sealed = {
  async getItem(name: string): Promise<string | null> {
    const stored = await AsyncStorage.getItem(name);
    if (stored === null) {
      return null;
    }
    // Outside the try: failing to read the key says nothing about the value.
    const key = await getKey();
    try {
      const plaintext = await aesDecryptAsync(AESSealedData.fromCombined(stored), key);
      return decoder.decode(plaintext);
    } catch {
      await AsyncStorage.removeItem(name);
      return null;
    }
  },

  async setItem(name: string, value: string): Promise<void> {
    const data = await aesEncryptAsync(encoder.encode(value), await getKey());
    await AsyncStorage.setItem(name, await data.combined('base64'));
  },

  async removeItem(name: string): Promise<void> {
    await AsyncStorage.removeItem(name);
  },
};

export const encryptedStorage = {
  getItem: (name: string) => inOrder(name, () => sealed.getItem(name)),
  setItem: (name: string, value: string) => inOrder(name, () => sealed.setItem(name, value)),
  removeItem: (name: string) => inOrder(name, () => sealed.removeItem(name)),
};

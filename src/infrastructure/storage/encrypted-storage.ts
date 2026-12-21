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
 * and reported as missing. The user is signed out instead of the app crashing.
 *
 * Native only: expo-secure-store has no web implementation.
 */

const KEY_ALIAS = 'ngm.storage-key.v1';

const encoder = new TextEncoder();
const decoder = new TextDecoder();

let keyPromise: Promise<AESEncryptionKey> | null = null;

async function loadOrCreateKey(): Promise<AESEncryptionKey> {
  const stored = await SecureStore.getItemAsync(KEY_ALIAS);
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

export const encryptedStorage = {
  async getItem(name: string): Promise<string | null> {
    const sealed = await AsyncStorage.getItem(name);
    if (sealed === null) {
      return null;
    }
    try {
      const plaintext = await aesDecryptAsync(AESSealedData.fromCombined(sealed), await getKey());
      return decoder.decode(plaintext);
    } catch {
      await AsyncStorage.removeItem(name);
      return null;
    }
  },

  async setItem(name: string, value: string): Promise<void> {
    const sealed = await aesEncryptAsync(encoder.encode(value), await getKey());
    await AsyncStorage.setItem(name, await sealed.combined('base64'));
  },

  async removeItem(name: string): Promise<void> {
    await AsyncStorage.removeItem(name);
  },
};

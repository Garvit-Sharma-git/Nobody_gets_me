import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Crypto from 'expo-crypto';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

/**
 * The app lock's PIN, kept only as a salted hash in the device keystore. The web preview has no
 * keystore, so it falls back to plain storage there.
 */
const KEY = 'ngm.lock';

export type StoredLock = { salt: string; hash: string; biometrics: boolean };

const read = (key: string) =>
  Platform.OS === 'web' ? AsyncStorage.getItem(key) : SecureStore.getItemAsync(key);
const write = (key: string, value: string) =>
  Platform.OS === 'web' ? AsyncStorage.setItem(key, value) : SecureStore.setItemAsync(key, value);
const remove = (key: string) =>
  Platform.OS === 'web' ? AsyncStorage.removeItem(key) : SecureStore.deleteItemAsync(key);

const hashPin = (pin: string, salt: string) =>
  Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, `${salt}:${pin}`);

export async function readLock(): Promise<StoredLock | null> {
  try {
    const raw = await read(KEY);
    return raw ? (JSON.parse(raw) as StoredLock) : null;
  } catch {
    return null;
  }
}

export async function savePin(pin: string, biometrics: boolean): Promise<void> {
  const salt = Crypto.randomUUID();
  await write(KEY, JSON.stringify({ salt, hash: await hashPin(pin, salt), biometrics }));
}

export async function checkPin(pin: string): Promise<boolean> {
  const stored = await readLock();
  return stored !== null && (await hashPin(pin, stored.salt)) === stored.hash;
}

export async function setBiometrics(biometrics: boolean): Promise<void> {
  const stored = await readLock();
  if (stored) {
    await write(KEY, JSON.stringify({ ...stored, biometrics }));
  }
}

export async function clearPin(): Promise<void> {
  await remove(KEY);
}

import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Crypto from 'expo-crypto';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

import { waitAfter } from '@/domain/lock/rules';

/**
 * The app lock's PIN, kept only as a salted hash in the device keystore. The web preview has no
 * keystore, so it falls back to plain storage there.
 */
const KEY = 'ngm.lock';
/** Says only that a lock was set, so the app stays locked if the keystore can't be read. */
const LOCK_ON = 'ngm.lock-on';

export type StoredLock = {
  salt: string;
  hash: string;
  biometrics: boolean;
  /** Wrong PINs in a row, kept so that closing the app doesn't start the count again. */
  wrongTries?: number;
  /** No PIN is checked before this time. */
  waitUntil?: number;
};

export type PinCheck = { ok: boolean; waitUntil: number };

const read = (key: string) =>
  Platform.OS === 'web' ? AsyncStorage.getItem(key) : SecureStore.getItemAsync(key);
const write = (key: string, value: string) =>
  Platform.OS === 'web' ? AsyncStorage.setItem(key, value) : SecureStore.setItemAsync(key, value);
const remove = (key: string) =>
  Platform.OS === 'web' ? AsyncStorage.removeItem(key) : SecureStore.deleteItemAsync(key);

const hashPin = (pin: string, salt: string) =>
  Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, `${salt}:${pin}`);

export async function readLock(): Promise<StoredLock | null> {
  const raw = await read(KEY);
  return raw ? (JSON.parse(raw) as StoredLock) : null;
}

/** Whether a lock was set, for when the keystore itself can't be read. */
export async function wasLockSet(): Promise<boolean> {
  return (await AsyncStorage.getItem(LOCK_ON).catch(() => null)) !== null;
}

export async function savePin(pin: string, biometrics: boolean): Promise<void> {
  const salt = Crypto.randomUUID();
  await write(KEY, JSON.stringify({ salt, hash: await hashPin(pin, salt), biometrics }));
  await AsyncStorage.setItem(LOCK_ON, '1').catch(() => {});
}

/** Checks a PIN. After a few wrong ones in a row, each further try has to wait. */
export async function checkPin(pin: string, now = Date.now()): Promise<PinCheck> {
  const stored = await readLock();
  if (!stored) {
    return { ok: false, waitUntil: 0 };
  }
  const { wrongTries = 0, waitUntil = 0, ...lock } = stored;
  // Never longer than the rule allows, even if the phone's clock was changed.
  if (waitUntil > now && waitUntil - now <= waitAfter(wrongTries)) {
    return { ok: false, waitUntil };
  }
  if ((await hashPin(pin, stored.salt)) === stored.hash) {
    if (wrongTries > 0) {
      await write(KEY, JSON.stringify(lock));
    }
    return { ok: true, waitUntil: 0 };
  }
  const wait = waitAfter(wrongTries + 1);
  const next = wait > 0 ? now + wait : 0;
  await write(KEY, JSON.stringify({ ...lock, wrongTries: wrongTries + 1, waitUntil: next }));
  return { ok: false, waitUntil: next };
}

export async function setBiometrics(biometrics: boolean): Promise<void> {
  const stored = await readLock();
  if (stored) {
    await write(KEY, JSON.stringify({ ...stored, biometrics }));
  }
}

export async function clearPin(): Promise<void> {
  await remove(KEY);
  await AsyncStorage.removeItem(LOCK_ON).catch(() => {});
}

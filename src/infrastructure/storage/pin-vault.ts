import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Crypto from 'expo-crypto';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

import { waitAfter } from '@/domain/lock/rules';
import { encryptedStorage } from '@/infrastructure/storage/encrypted-storage';
import {
  createPinHash,
  matchesPin,
  PIN_COST,
  type PinCost,
  wrapHash,
} from '@/infrastructure/storage/pin-hash';

/**
 * The app lock's PIN, kept only as a salted scrypt hash in the device keystore. A browser has no
 * keystore, so there it goes in the encrypted storage, which also moves over a plain copy from before.
 */
const KEY = 'ngm.lock';
/** Says only that a lock was set, so the app stays locked if the keystore can't be read. */
const LOCK_ON = 'ngm.lock-on';

export type StoredLock = {
  salt: string;
  hash: string;
  /** What scrypt cost to make `hash`. Missing on a lock set before scrypt, until it's upgraded. */
  cost?: PinCost;
  biometrics: boolean;
  /** Wrong PINs in a row, kept so that closing the app doesn't start the count again. */
  wrongTries?: number;
  /** No PIN is checked before this time. */
  waitUntil?: number;
};

export type PinCheck = { ok: boolean; waitUntil: number };

const read = (key: string) =>
  Platform.OS === 'web' ? encryptedStorage.getItem(key) : SecureStore.getItemAsync(key);
const write = (key: string, value: string) =>
  Platform.OS === 'web'
    ? encryptedStorage.setItem(key, value)
    : SecureStore.setItemAsync(key, value);
const remove = (key: string) =>
  Platform.OS === 'web' ? encryptedStorage.removeItem(key) : SecureStore.deleteItemAsync(key);

/**
 * Changes to the lock run one at a time. Hashing takes a moment, so without this several PINs tried
 * at once would count as one, and an upgrade could bring back a lock just turned off.
 */
let last: Promise<unknown> = Promise.resolve();

function inTurn<T>(task: () => Promise<T>): Promise<T> {
  const run = last.then(task, task);
  last = run.catch(() => {});
  return run;
}

export async function readLock(): Promise<StoredLock | null> {
  const raw = await read(KEY);
  return raw ? (JSON.parse(raw) as StoredLock) : null;
}

/** Whether a lock was set, for when the keystore itself can't be read. */
export async function wasLockSet(): Promise<boolean> {
  return (await AsyncStorage.getItem(LOCK_ON).catch(() => null)) !== null;
}

export function savePin(pin: string, biometrics: boolean): Promise<void> {
  return inTurn(async () => {
    const salt = Crypto.randomUUID();
    const hash = await createPinHash(pin, salt, PIN_COST);
    await write(KEY, JSON.stringify({ salt, hash, cost: PIN_COST, biometrics }));
    await AsyncStorage.setItem(LOCK_ON, '1').catch(() => {});
  });
}

/** The stored lock, with a hash from before scrypt upgraded. The PIN stays the same. */
async function readStrongLock(): Promise<(StoredLock & { cost: PinCost }) | null> {
  const stored = await readLock();
  if (!stored) {
    return null;
  }
  if (stored.cost) {
    return { ...stored, cost: stored.cost };
  }
  const hash = await wrapHash(stored.hash, stored.salt, PIN_COST);
  const strong = { ...stored, hash, cost: PIN_COST };
  // If it can't be saved now, the old one still works and the next launch tries again.
  await write(KEY, JSON.stringify(strong)).catch(() => {});
  return strong;
}

/** Upgrades a lock set before scrypt, without needing the PIN. Does nothing otherwise. */
export function strengthenLock(): Promise<void> {
  return inTurn(async () => {
    await readStrongLock();
  });
}

/** Checks a PIN. After a few wrong ones in a row, each further try has to wait. */
export function checkPin(pin: string, now = Date.now()): Promise<PinCheck> {
  return inTurn(async () => {
    const stored = await readStrongLock();
    if (!stored) {
      return { ok: false, waitUntil: 0 };
    }
    const { wrongTries = 0, waitUntil = 0, ...lock } = stored;
    // Never longer than the rule allows, even if the phone's clock was changed.
    if (waitUntil > now && waitUntil - now <= waitAfter(wrongTries)) {
      return { ok: false, waitUntil };
    }
    const wait = waitAfter(wrongTries + 1);
    const next = wait > 0 ? now + wait : 0;
    // Counted as wrong before it's checked, so closing the app during the check can't skip the count.
    await write(
      KEY,
      JSON.stringify({ ...lock, wrongTries: wrongTries + 1, waitUntil: next }),
    ).catch(() => {});
    if (await matchesPin(pin, lock)) {
      await write(KEY, JSON.stringify(lock)).catch(() => {});
      return { ok: true, waitUntil: 0 };
    }
    return { ok: false, waitUntil: next };
  });
}

export function setBiometrics(biometrics: boolean): Promise<void> {
  return inTurn(async () => {
    const stored = await readLock();
    if (stored) {
      await write(KEY, JSON.stringify({ ...stored, biometrics }));
    }
  });
}

export function clearPin(): Promise<void> {
  return inTurn(async () => {
    await remove(KEY);
    await AsyncStorage.removeItem(LOCK_ON).catch(() => {});
  });
}

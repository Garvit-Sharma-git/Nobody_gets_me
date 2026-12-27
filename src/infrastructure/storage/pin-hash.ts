import { scryptAsync } from '@noble/hashes/scrypt.js';
import * as Crypto from 'expo-crypto';
import { Platform } from 'react-native';

/**
 * Turns the app lock's PIN into a hash that is slow to guess against, with scrypt.
 *
 * What scrypt is given is the SHA-256 hash that locks used to be stored as, not the PIN itself. That
 * way a lock from before can be upgraded as it is, without waiting for someone to type their PIN.
 *
 * On a phone scrypt runs in JavaScript without a compiler, so the cost is what a phone can do in
 * about a second, which is below OWASP's minimum. There the hash is also encrypted by the keystore,
 * and that is the main protection. A browser has no keystore but runs scrypt far faster, so it uses
 * an OWASP minimum setting. Four digits are only 10,000 PINs, so no hash alone can protect one.
 */
export type PinCost = { N: number; r: number; p: number };

export const PIN_COST: PinCost =
  Platform.OS === 'web' ? { N: 2 ** 14, r: 8, p: 5 } : { N: 2 ** 12, r: 8, p: 1 };

const toHex = (bytes: Uint8Array) =>
  Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');

/** Upgrades a SHA-256 hash from before scrypt. */
export async function wrapHash(hash: string, salt: string, cost: PinCost): Promise<string> {
  const encoder = new TextEncoder();
  const { N, r, p } = cost;
  return toHex(
    await scryptAsync(encoder.encode(hash), encoder.encode(salt), { N, r, p, dkLen: 32 }),
  );
}

export async function createPinHash(pin: string, salt: string, cost: PinCost): Promise<string> {
  const digest = await Crypto.digestStringAsync(
    Crypto.CryptoDigestAlgorithm.SHA256,
    `${salt}:${pin}`,
  );
  return wrapHash(digest, salt, cost);
}

export async function matchesPin(
  pin: string,
  lock: { salt: string; hash: string; cost: PinCost },
): Promise<boolean> {
  return (await createPinHash(pin, lock.salt, lock.cost)) === lock.hash;
}

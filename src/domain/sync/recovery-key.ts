/**
 * The recovery key that opens someone's history on another phone. The phone makes it from 15
 * random bytes (120 bits) and shows it once, as 24 characters in six groups of four, from an
 * alphabet with no look-alikes (Crockford's base 32). Only the person ever holds it: the account
 * keeps the history's key sealed with it, so without it nobody can open the history, us included.
 */

const ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';

export const RECOVERY_KEY_BYTES = 15;

const LENGTH = 24;
const GROUP = 4;

const grouped = (chars: string) => chars.match(new RegExp(`.{1,${GROUP}}`, 'g'))?.join('-') ?? '';

/** The key for these random bytes, such as `7KQ2-M9XD-…`. */
export function recoveryKeyFrom(bytes: Uint8Array): string {
  if (bytes.length !== RECOVERY_KEY_BYTES) {
    throw new Error(`A recovery key needs ${RECOVERY_KEY_BYTES} bytes`);
  }
  let chars = '';
  let value = 0;
  let bits = 0;
  for (const byte of bytes) {
    value = ((value << 8) | byte) & 0xfff;
    bits += 8;
    while (bits >= 5) {
      chars += ALPHABET[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  return grouped(chars);
}

/**
 * The key as it was typed, tidied: any case, with or without dashes or spaces, and with O, I and
 * L read as the 0 and 1 they look like. Null when it can't be a recovery key.
 */
export function normalizeRecoveryKey(typed: string): string | null {
  const chars = typed
    .toUpperCase()
    .replace(/[\s\-–—_.]/g, '')
    .replace(/O/g, '0')
    .replace(/[IL]/g, '1');
  if (chars.length !== LENGTH || [...chars].some((char) => !ALPHABET.includes(char))) {
    return null;
  }
  return grouped(chars);
}

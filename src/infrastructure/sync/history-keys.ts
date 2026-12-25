import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  AESEncryptionKey,
  AESSealedData,
  aesDecryptAsync,
  aesEncryptAsync,
  CryptoDigestAlgorithm,
  digest,
  getRandomBytes,
} from 'expo-crypto';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

import type { AccountKey, HistoryKeys, HistoryLock } from '@/application/ports/history-sync';
import { RECOVERY_KEY_BYTES, recoveryKeyFrom } from '@/domain/sync/recovery-key';

/**
 * History keys, end to end. Each account's history has its own random AES-256 key, made on the
 * phone. The account keeps it only sealed (AES-256-GCM) with a key worked out from the person's
 * recovery key, which has 120 random bits, so it can't be guessed and needs no slow stretching.
 * Every entry is sealed with the history key, and bound to the account and its name, so the
 * server can neither read an entry nor pass one off as another.
 *
 * On a phone, the opened key is kept in the platform keystore (expo-secure-store, left out of
 * backups), with the recovery key so Settings can show it again. The web app, which has no
 * keystore, keeps it in the browser's storage, like the rest of its data.
 */

const KEPT = 'ngm.history-key.v1';

const encoder = new TextEncoder();
const decoder = new TextDecoder();

const hex = (bytes: Uint8Array) =>
  Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');

const fromHex = (text: string) =>
  new Uint8Array((text.match(/../g) ?? []).map((pair) => Number.parseInt(pair, 16)));

async function sha256(...parts: (string | Uint8Array)[]): Promise<Uint8Array> {
  const chunks = parts.map((part) => (typeof part === 'string' ? encoder.encode(part) : part));
  const joined = new Uint8Array(chunks.reduce((sum, chunk) => sum + chunk.length, 0));
  let offset = 0;
  for (const chunk of chunks) {
    joined.set(chunk, offset);
    offset += chunk.length;
  }
  return new Uint8Array(await digest(CryptoDigestAlgorithm.SHA256, joined));
}

/** The key that seals the history key, from the recovery key as `normalizeRecoveryKey` gives it. */
async function unlockingKey(recoveryKey: string): Promise<AESEncryptionKey> {
  return AESEncryptionKey.import(await sha256('ngm.recovery.v1:', recoveryKey.replace(/-/g, '')));
}

const keyContext = (uid: string, keyId: string) => encoder.encode(`ngm.key.v1/${uid}/${keyId}`);
const itemContext = (uid: string, name: string) => encoder.encode(`ngm.item.v1/${uid}/${name}`);

/** The raw history key behind each lock, so it can be kept on this phone. */
const rawOf = new WeakMap<HistoryLock, Uint8Array>();

async function lockFor(uid: string, keyId: string, raw: Uint8Array): Promise<HistoryLock> {
  const key = await AESEncryptionKey.import(raw);
  // Names come from a key of their own, so they say nothing even about each other.
  const naming = hex(await sha256('ngm.names.v1:', raw));
  const names = new Map<string, string>();
  const lock: HistoryLock = {
    keyId,
    async nameOf(entry) {
      let name = names.get(entry);
      if (!name) {
        name = hex(await sha256(naming, ':', entry));
        names.set(entry, name);
      }
      return name;
    },
    async seal(name, text) {
      const sealed = await aesEncryptAsync(encoder.encode(text), key, {
        additionalData: itemContext(uid, name),
      });
      return sealed.combined('base64');
    },
    async open(name, data) {
      try {
        const opened = await aesDecryptAsync(AESSealedData.fromCombined(data), key, {
          additionalData: itemContext(uid, name),
        });
        return decoder.decode(opened);
      } catch {
        return null;
      }
    },
  };
  rawOf.set(lock, raw);
  return lock;
}

type Kept = { uid: string; keyId: string; key: string; recoveryKey: string };

const storage =
  Platform.OS === 'web'
    ? {
        get: () => AsyncStorage.getItem(KEPT),
        set: (value: string) => AsyncStorage.setItem(KEPT, value),
        remove: () => AsyncStorage.removeItem(KEPT),
      }
    : {
        get: () => SecureStore.getItemAsync(KEPT),
        set: (value: string) => SecureStore.setItemAsync(KEPT, value),
        remove: () => SecureStore.deleteItemAsync(KEPT),
      };

export const historyKeys: HistoryKeys = {
  async create(uid) {
    const raw = getRandomBytes(32);
    const keyId = hex(getRandomBytes(16));
    const recoveryKey = recoveryKeyFrom(getRandomBytes(RECOVERY_KEY_BYTES));
    const sealed = await aesEncryptAsync(raw, await unlockingKey(recoveryKey), {
      additionalData: keyContext(uid, keyId),
    });
    const key: AccountKey = { keyId, sealed: await sealed.combined('base64') };
    return { lock: await lockFor(uid, keyId, raw), recoveryKey, key };
  },

  async unseal(uid, { keyId, sealed }, recoveryKey) {
    let raw: Uint8Array;
    try {
      raw = await aesDecryptAsync(
        AESSealedData.fromCombined(sealed),
        await unlockingKey(recoveryKey),
        {
          additionalData: keyContext(uid, keyId),
        },
      );
    } catch {
      return null;
    }
    return raw.length === 32 ? lockFor(uid, keyId, raw) : null;
  },

  async keep(uid, lock, recoveryKey) {
    const raw = rawOf.get(lock);
    if (!raw) {
      throw new Error('Only a key made or opened here can be kept');
    }
    const kept: Kept = { uid, keyId: lock.keyId, key: hex(raw), recoveryKey };
    await storage.set(JSON.stringify(kept));
  },

  async kept(uid) {
    const saved = await storage.get();
    if (!saved) {
      return null;
    }
    let kept: Partial<Kept>;
    try {
      kept = JSON.parse(saved) as Partial<Kept>;
    } catch {
      return null;
    }
    if (kept.uid !== uid || !kept.keyId || !kept.key || !kept.recoveryKey) {
      return null;
    }
    return {
      lock: await lockFor(uid, kept.keyId, fromHex(kept.key)),
      recoveryKey: kept.recoveryKey,
    };
  },

  async forget() {
    await storage.remove();
  },
};

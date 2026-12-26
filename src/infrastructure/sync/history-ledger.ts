import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';

import type { SyncLedger, SyncLedgerStore } from '@/application/ports/history-sync';
import { encryptedStorage } from '@/infrastructure/storage/encrypted-storage';

const NAME = 'ngm.history-ledger';

/**
 * What this phone has sent and taken in, encrypted with the same device key as the saved cards
 * and calls. If that key is lost, such as after a reinstall, the ledger goes with them, so an
 * empty phone is never mistaken for one where everything was deleted.
 */
const storage = Platform.OS === 'web' ? AsyncStorage : encryptedStorage;

export const historyLedger: SyncLedgerStore = {
  async load() {
    const saved = await storage.getItem(NAME);
    if (!saved) {
      return null;
    }
    const ledger = JSON.parse(saved) as Partial<SyncLedger>;
    return typeof ledger.uid === 'string' &&
      typeof ledger.keyId === 'string' &&
      ledger.synced &&
      typeof ledger.synced === 'object'
      ? {
          uid: ledger.uid,
          keyId: ledger.keyId,
          cursor: ledger.cursor ?? null,
          synced: ledger.synced,
        }
      : null;
  },
  save: (ledger) => storage.setItem(NAME, JSON.stringify(ledger)),
  clear: () => storage.removeItem(NAME),
};

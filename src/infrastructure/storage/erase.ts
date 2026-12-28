import AsyncStorage from '@react-native-async-storage/async-storage';

import { clearPin } from '@/infrastructure/storage/pin-vault';
import { secureStorage } from '@/infrastructure/storage/secure-json-storage';

/** What people wrote or said, encrypted where the phone can. */
const SEALED = ['ngm.reflections', 'ngm.calls', 'ngm.feedback'];
/** Counts, small settings and a waiting request for Plus. Onboarding's flags stay: they hold being under 18. */
const PLAIN = ['ngm.plans', 'ngm.preferences', 'ngm.plus-request'];
/** Says that clearing this phone was started, so it can be finished if the app closed first. */
const CLEARING = 'ngm.clearing';

const PAUSES_MS = [150, 600];

type Storage = Pick<typeof AsyncStorage, 'getItem' | 'removeItem'>;

async function removeAndCheck(storage: Storage, key: string): Promise<void> {
  await storage.removeItem(key);
  if ((await storage.getItem(key)) !== null) {
    throw new Error('still there');
  }
}

/**
 * Removes the saved entries themselves, not only what's in them, and checks that each is gone.
 * True only once they all are.
 */
export async function eraseSaved(): Promise<boolean> {
  for (let tried = 0; ; tried += 1) {
    const results = await Promise.allSettled([
      ...SEALED.map((key) => removeAndCheck(secureStorage, key)),
      ...PLAIN.map((key) => removeAndCheck(AsyncStorage, key)),
      clearPin(),
    ]);
    if (results.every((result) => result.status === 'fulfilled')) {
      return true;
    }
    if (tried >= PAUSES_MS.length) {
      return false;
    }
    await new Promise((resolve) => setTimeout(resolve, PAUSES_MS[tried]));
  }
}

export const clearing = {
  start: () => AsyncStorage.setItem(CLEARING, '1').catch(() => {}),
  done: () => AsyncStorage.removeItem(CLEARING).catch(() => {}),
  wasStarted: async () => (await AsyncStorage.getItem(CLEARING).catch(() => null)) !== null,
};

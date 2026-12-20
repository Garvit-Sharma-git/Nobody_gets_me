import { create } from 'zustand';

import type { LockState } from '@/application/ports/state';
import { unlockWithBiometrics } from '@/infrastructure/device/biometrics';
import {
  checkPin,
  clearPin,
  readLock,
  savePin,
  setBiometrics,
} from '@/infrastructure/storage/pin-vault';

/**
 * The PIN or biometric lock that keeps reflections private on a shared phone. It locks when
 * the app opens, and again after a minute in the background.
 */
export const useLockStore = create<LockState>()((set, get) => ({
  loaded: false,
  enabled: false,
  biometrics: false,
  locked: false,
  load: async () => {
    const stored = await readLock();
    set({
      loaded: true,
      enabled: stored !== null,
      biometrics: stored?.biometrics ?? false,
      locked: stored !== null,
    });
  },
  enable: async (pin, biometrics) => {
    await savePin(pin, biometrics);
    set({ enabled: true, biometrics, locked: false });
  },
  disable: async () => {
    await clearPin();
    set({ enabled: false, biometrics: false, locked: false });
  },
  setBiometrics: async (biometrics) => {
    await setBiometrics(biometrics);
    set({ biometrics });
  },
  tryPin: async (pin) => {
    const ok = await checkPin(pin);
    if (ok) {
      set({ locked: false });
    }
    return ok;
  },
  tryBiometrics: async () => {
    if (!get().biometrics) {
      return false;
    }
    const unlocked = await unlockWithBiometrics();
    if (unlocked) {
      set({ locked: false });
    }
    return unlocked;
  },
  lock: () => {
    if (get().enabled) {
      set({ locked: true });
    }
  },
}));

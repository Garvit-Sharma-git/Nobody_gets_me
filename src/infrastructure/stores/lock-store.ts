import { create } from 'zustand';

import type { LockState } from '@/application/ports/state';
import { unlockWithBiometrics } from '@/infrastructure/device/biometrics';
import {
  checkPin,
  clearPin,
  readLock,
  savePin,
  setBiometrics,
  strengthenLock,
  wasLockSet,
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
  waitUntil: 0,
  load: async () => {
    let stored;
    try {
      stored = await readLock();
    } catch {
      // The keystore can't be read. If a lock was set, the app stays locked rather than opening.
      const locked = await wasLockSet();
      set({ loaded: true, enabled: locked, biometrics: false, locked });
      return;
    }
    set({
      loaded: true,
      enabled: stored !== null,
      biometrics: stored?.biometrics ?? false,
      locked: stored !== null,
      waitUntil: stored?.waitUntil ?? 0,
    });
    if (stored) {
      strengthenLock().catch(() => {});
    }
  },
  enable: async (pin, biometrics) => {
    await savePin(pin, biometrics);
    set({ enabled: true, biometrics, locked: false, waitUntil: 0 });
  },
  disable: async () => {
    await clearPin();
    set({ enabled: false, biometrics: false, locked: false, waitUntil: 0 });
  },
  setBiometrics: async (biometrics) => {
    await setBiometrics(biometrics);
    set({ biometrics });
  },
  tryPin: async (pin) => {
    try {
      const { ok, waitUntil } = await checkPin(pin);
      set(ok ? { locked: false, waitUntil } : { waitUntil });
      return ok;
    } catch {
      return false;
    }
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

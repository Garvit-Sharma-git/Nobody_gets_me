import * as LocalAuthentication from 'expo-local-authentication';
import { create } from 'zustand';

import { checkPin, clearPin, readLock, savePin, setBiometrics } from '@/features/lock/pin';

/** How long the app can sit in the background before it locks again. */
export const RELOCK_AFTER_MS = 60_000;

type LockState = {
  /** The stored lock has been read; until then the app shows nothing. */
  loaded: boolean;
  enabled: boolean;
  biometrics: boolean;
  locked: boolean;
  load: () => Promise<void>;
  enable: (pin: string, biometrics: boolean) => Promise<void>;
  disable: () => Promise<void>;
  setBiometrics: (biometrics: boolean) => Promise<void>;
  tryPin: (pin: string) => Promise<boolean>;
  tryBiometrics: () => Promise<boolean>;
  lock: () => void;
};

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
    try {
      const result = await LocalAuthentication.authenticateAsync({
        promptMessage: 'Unlock your reflections',
        cancelLabel: 'Use PIN',
        disableDeviceFallback: true,
      });
      if (result.success) {
        set({ locked: false });
      }
      return result.success;
    } catch {
      // Face ID isn't available in Expo Go; the PIN always works.
      return false;
    }
  },
  lock: () => {
    if (get().enabled) {
      set({ locked: true });
    }
  },
}));

/** Whether this phone can unlock with a fingerprint or face, so the option can be offered. */
export async function canUseBiometrics(): Promise<boolean> {
  try {
    return (
      (await LocalAuthentication.hasHardwareAsync()) &&
      (await LocalAuthentication.isEnrolledAsync())
    );
  } catch {
    return false;
  }
}

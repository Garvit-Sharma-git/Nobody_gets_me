import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSyncExternalStore } from 'react';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import type { Habit } from '@/features/onboarding/content';
import { getAppStatus } from '@/features/onboarding/steps';
import type { AppStatus, OnboardingData } from '@/features/onboarding/types';
import { PRIVACY_NOTICE_VERSION } from '@/features/privacy/notice';
import type { Interest } from '@/features/reflect/taxonomy';

type OnboardingActions = {
  /** What they said they usually do. It words the last step, and is never saved. */
  habit: Habit | null;
  setHabit: (habit: Habit | null) => void;
  /** Set when onboarding ends with "Start my first session". Never saved. */
  openFirstSession: boolean;
  clearFirstSession: () => void;
  blockAsUnderage: () => void;
  /** Withdraws consent; the app can't create anything new until it's given again. */
  withdrawPrivacy: () => void;
  /** The promise step: 18 or older, privacy notice agreed, safety note seen. */
  acceptPromise: (version: string) => void;
  /** The last step: finishes onboarding with what they picked earlier, which may be nothing. */
  complete: (interests: Interest[], options?: { startSession?: boolean }) => void;
  setInterests: (interests: Interest[]) => void;
  reset: () => void;
};

export const initialOnboardingData: OnboardingData = {
  adultConfirmedAt: null,
  ageBlockedAt: null,
  privacyConsent: null,
  safetyAcknowledgedAt: null,
  completedAt: null,
  interests: [],
};

const now = () => new Date().toISOString();

/**
 * Onboarding progress, saved on the device. These are non-sensitive flags, so they use
 * plain AsyncStorage. When the backend is connected, the consent record will also be stored
 * server-side so it can be shown on request.
 */
export const useOnboardingStore = create<OnboardingData & OnboardingActions>()(
  persist(
    (set) => ({
      ...initialOnboardingData,
      blockAsUnderage: () => set({ ageBlockedAt: now() }),
      withdrawPrivacy: () => set({ privacyConsent: null }),
      acceptPromise: (version) =>
        set((state) => {
          const at = now();
          return {
            adultConfirmedAt: state.adultConfirmedAt ?? at,
            privacyConsent: { version, acceptedAt: at },
            safetyAcknowledgedAt: state.safetyAcknowledgedAt ?? at,
          };
        }),
      habit: null,
      setHabit: (habit) => set({ habit }),
      openFirstSession: false,
      clearFirstSession: () => set({ openFirstSession: false }),
      complete: (interests, options) =>
        set({
          completedAt: now(),
          interests,
          habit: null,
          openFirstSession: options?.startSession ?? false,
        }),
      setInterests: (interests) => set({ interests }),
      reset: () => set({ ...initialOnboardingData, habit: null, openFirstSession: false }),
    }),
    {
      name: 'ngm.onboarding',
      version: 2,
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (state): OnboardingData => ({
        adultConfirmedAt: state.adultConfirmedAt,
        ageBlockedAt: state.ageBlockedAt,
        privacyConsent: state.privacyConsent,
        safetyAcknowledgedAt: state.safetyAcknowledgedAt,
        completedAt: state.completedAt,
        interests: state.interests,
      }),
      migrate: (persisted, version) => {
        const state = (persisted ?? {}) as Partial<OnboardingData> & { startContext?: string };
        const { startContext, ...rest } = state;
        if (version < 2) {
          const interests: Interest[] =
            startContext === 'dating' || startContext === 'friendship' ? [startContext] : [];
          return { ...initialOnboardingData, ...rest, interests };
        }
        return { ...initialOnboardingData, ...rest };
      },
    },
  ),
);

/** True once saved progress has been read from the device. */
export function useOnboardingHydrated(): boolean {
  return useSyncExternalStore(
    (onChange) => useOnboardingStore.persist.onFinishHydration(onChange),
    () => useOnboardingStore.persist.hasHydrated(),
  );
}

export function useAppStatus(): AppStatus {
  return useOnboardingStore((state) => getAppStatus(state, PRIVACY_NOTICE_VERSION));
}

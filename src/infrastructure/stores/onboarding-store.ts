import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import type { OnboardingState } from '@/application/ports/state';
import type { Interest } from '@/domain/clarity/taxonomy';
import { initialOnboardingData } from '@/domain/onboarding/steps';
import type { OnboardingData } from '@/domain/onboarding/types';

const now = () => new Date().toISOString();

const dataOf = (state: OnboardingData): OnboardingData => ({
  adultConfirmedAt: state.adultConfirmedAt,
  ageBlockedAt: state.ageBlockedAt,
  privacyConsent: state.privacyConsent,
  safetyAcknowledgedAt: state.safetyAcknowledgedAt,
  completedAt: state.completedAt,
  interests: state.interests,
  supportMode: state.supportMode,
});

/**
 * Onboarding progress, saved on the device. These are non-sensitive flags and choices, so they
 * use plain AsyncStorage. The account keeps a copy of the choices (see
 * `application/onboarding/onboarding.ts`), so they come back after logging in again.
 */
export const useOnboardingStore = create<OnboardingState>()(
  persist(
    (set) => ({
      ...initialOnboardingData,
      blockAsUnderage: () => set({ ageBlockedAt: now() }),
      confirmAdult: (at) =>
        set((state) => ({ adultConfirmedAt: state.adultConfirmedAt ?? at ?? now() })),
      withdrawPrivacy: () => set({ privacyConsent: null }),
      acceptPromise: (version, at = now()) =>
        set((state) => ({
          privacyConsent: { version, acceptedAt: at },
          safetyAcknowledgedAt: state.safetyAcknowledgedAt ?? at,
        })),
      openFirstSession: false,
      clearFirstSession: () => set({ openFirstSession: false }),
      complete: (options) =>
        set({
          completedAt: options?.at ?? now(),
          openFirstSession: options?.startSession ?? false,
        }),
      setInterests: (interests) => set({ interests }),
      setSupportMode: (supportMode) => set({ supportMode }),
      adopt: (data) => set(dataOf(data)),
      reset: () => set({ ...initialOnboardingData, openFirstSession: false }),
    }),
    {
      name: 'ngm.onboarding',
      version: 3,
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (state): OnboardingData => dataOf(state),
      migrate: (persisted, version) => {
        const state = (persisted ?? {}) as Partial<OnboardingData> & { startContext?: string };
        const { startContext, ...rest } = state;
        if (version < 2) {
          const interests: Interest[] =
            startContext === 'dating' || startContext === 'friendship' ? [startContext] : [];
          return { ...initialOnboardingData, ...rest, interests };
        }
        // Version 3 added the support mode, which starts unpicked.
        return { ...initialOnboardingData, ...rest };
      },
    },
  ),
);

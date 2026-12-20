import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import type { OnboardingState } from '@/application/ports/state';
import type { Interest } from '@/domain/clarity/taxonomy';
import { initialOnboardingData } from '@/domain/onboarding/steps';
import type { OnboardingData } from '@/domain/onboarding/types';

const now = () => new Date().toISOString();

/**
 * Onboarding progress, saved on the device. These are non-sensitive flags, so they use
 * plain AsyncStorage. When the backend is connected, the consent record will also be stored
 * server-side so it can be shown on request.
 */
export const useOnboardingStore = create<OnboardingState>()(
  persist(
    (set) => ({
      ...initialOnboardingData,
      blockAsUnderage: () => set({ ageBlockedAt: now() }),
      confirmAdult: (at) =>
        set((state) => ({ adultConfirmedAt: state.adultConfirmedAt ?? at ?? now() })),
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

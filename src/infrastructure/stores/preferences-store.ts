import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import type { PreferencesState } from '@/application/ports/state';
import { DEFAULT_PREFERENCES, type Preferences } from '@/domain/preferences/preferences';

/** Small settings that aren't sensitive, saved on the device. */
export const usePreferencesStore = create<PreferencesState>()(
  persist(
    (set) => ({
      ...DEFAULT_PREFERENCES,
      setRevisitReminders: (revisitReminders) => set({ revisitReminders }),
      setCallVoice: (callVoice) => set({ callVoice }),
      setSounds: (sounds) => set({ sounds }),
      setPauseAnimal: (pauseAnimal) => set({ pauseAnimal }),
      reset: () => set(DEFAULT_PREFERENCES),
    }),
    {
      name: 'ngm.preferences',
      version: 5,
      storage: createJSONStorage(() => AsyncStorage),
      partialize: ({ revisitReminders, callVoice, sounds, pauseAnimal }) => ({
        revisitReminders,
        callVoice,
        sounds,
        pauseAnimal,
      }),
      migrate: (persisted, version) => {
        const state = (persisted ?? {}) as Partial<Preferences> & { checkIns?: boolean };
        return {
          revisitReminders:
            version < 2 ? (state.checkIns ?? true) : (state.revisitReminders ?? true),
          // Before version 5 the voice had no gender, so the person picks again, once.
          callVoice: version < 5 ? null : (state.callVoice ?? null),
          sounds: state.sounds ?? DEFAULT_PREFERENCES.sounds,
          pauseAnimal: state.pauseAnimal ?? DEFAULT_PREFERENCES.pauseAnimal,
        };
      },
    },
  ),
);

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
      reset: () => set(DEFAULT_PREFERENCES),
    }),
    {
      name: 'ngm.preferences',
      version: 3,
      storage: createJSONStorage(() => AsyncStorage),
      partialize: ({ revisitReminders, callVoice }) => ({ revisitReminders, callVoice }),
      migrate: (persisted, version) => {
        const state = (persisted ?? {}) as Partial<Preferences> & { checkIns?: boolean };
        return {
          revisitReminders:
            version < 2 ? (state.checkIns ?? true) : (state.revisitReminders ?? true),
          callVoice: state.callVoice ?? DEFAULT_PREFERENCES.callVoice,
        };
      },
    },
  ),
);

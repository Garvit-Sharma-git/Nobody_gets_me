import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

type PreferencesState = {
  /** Offer a revisit reminder after saving a card. Nothing is ever scheduled unasked. */
  revisitReminders: boolean;
  setRevisitReminders: (on: boolean) => void;
  reset: () => void;
};

/** Small settings that aren't sensitive, saved on the device. */
export const usePreferencesStore = create<PreferencesState>()(
  persist(
    (set) => ({
      revisitReminders: true,
      setRevisitReminders: (revisitReminders) => set({ revisitReminders }),
      reset: () => set({ revisitReminders: true }),
    }),
    {
      name: 'ngm.preferences',
      version: 2,
      storage: createJSONStorage(() => AsyncStorage),
      partialize: ({ revisitReminders }) => ({ revisitReminders }),
      migrate: (persisted, version) => {
        const state = (persisted ?? {}) as { checkIns?: boolean; revisitReminders?: boolean };
        return {
          revisitReminders:
            version < 2 ? (state.checkIns ?? true) : (state.revisitReminders ?? true),
        };
      },
    },
  ),
);

import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import type { VoiceStyle } from '@/features/calls/types';

type Preferences = {
  /** Offer a revisit reminder after saving a card. Nothing is ever scheduled unasked. */
  revisitReminders: boolean;
  /** The voice picked for the last call, offered first next time. */
  callVoice: VoiceStyle;
};

type PreferencesState = Preferences & {
  setRevisitReminders: (on: boolean) => void;
  setCallVoice: (voice: VoiceStyle) => void;
  reset: () => void;
};

const defaults: Preferences = { revisitReminders: true, callVoice: 'warm' };

/** Small settings that aren't sensitive, saved on the device. */
export const usePreferencesStore = create<PreferencesState>()(
  persist(
    (set) => ({
      ...defaults,
      setRevisitReminders: (revisitReminders) => set({ revisitReminders }),
      setCallVoice: (callVoice) => set({ callVoice }),
      reset: () => set(defaults),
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
          callVoice: state.callVoice ?? defaults.callVoice,
        };
      },
    },
  ),
);

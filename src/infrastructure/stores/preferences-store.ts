import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import type { PreferencesState } from '@/application/ports/state';
import { offeredVoice } from '@/domain/calls/voices';
import { DEFAULT_PREFERENCES, type Preferences } from '@/domain/preferences/preferences';
import { parseEveningTime } from '@/domain/reminders/evening';

/** Small settings that aren't sensitive, saved on the device. */
export const usePreferencesStore = create<PreferencesState>()(
  persist(
    (set) => ({
      ...DEFAULT_PREFERENCES,
      setRevisitReminders: (revisitReminders) => set({ revisitReminders }),
      // Only the clear voice is offered, so any voice is kept as the clear one of its gender.
      setCallVoice: (callVoice) =>
        set({ callVoice: callVoice ? offeredVoice(callVoice.gender) : null }),
      setSounds: (sounds) => set({ sounds }),
      setPauseAnimal: (pauseAnimal) => set({ pauseAnimal }),
      setEveningCall: (eveningCall) => set({ eveningCall }),
      reset: () => set(DEFAULT_PREFERENCES),
    }),
    {
      name: 'ngm.preferences',
      version: 7,
      storage: createJSONStorage(() => AsyncStorage),
      partialize: ({ revisitReminders, callVoice, sounds, pauseAnimal, eveningCall }) => ({
        revisitReminders,
        callVoice,
        sounds,
        pauseAnimal,
        eveningCall,
      }),
      migrate: (persisted, version) => {
        const state = (persisted ?? {}) as Partial<Preferences> & { checkIns?: boolean };
        return {
          revisitReminders:
            version < 2 ? (state.checkIns ?? true) : (state.revisitReminders ?? true),
          // Before version 5 the voice had no gender, so the person picks again, once.
          // Before version 7 there were three styles; each becomes the clear voice of its gender.
          callVoice: version < 5 || !state.callVoice ? null : offeredVoice(state.callVoice.gender),
          sounds: state.sounds ?? DEFAULT_PREFERENCES.sounds,
          pauseAnimal: state.pauseAnimal ?? DEFAULT_PREFERENCES.pauseAnimal,
          // Before version 6 there was no evening call, so it stays off.
          eveningCall: parseEveningTime(state.eveningCall),
        };
      },
    },
  ),
);

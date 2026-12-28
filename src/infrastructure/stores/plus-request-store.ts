import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import type { PlusRequestState } from '@/application/ports/state';

/**
 * A request for Plus that's waiting for an account: only a time, saved on the device in plain
 * AsyncStorage until `application/plans/plus-request.ts` has told the account.
 */
export const usePlusRequestStore = create<PlusRequestState>()(
  persist(
    (set) => ({
      pendingAt: null,
      ask: (at) => set((state) => ({ pendingAt: state.pendingAt ?? at })),
      clear: () => set({ pendingAt: null }),
    }),
    {
      name: 'ngm.plus-request',
      version: 1,
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (state) => ({ pendingAt: state.pendingAt }),
    },
  ),
);

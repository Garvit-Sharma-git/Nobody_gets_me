import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import type { PlansState } from '@/application/ports/state';
import { monthKey, type PlanUsage, withLimitReached, withSessionUsed } from '@/domain/plans/plans';

/** How many of the free trial's sessions are used. A count only, nothing about the sessions. */
export const usePlansStore = create<PlansState>()(
  persist(
    (set) => ({
      month: monthKey(new Date()),
      used: 0,
      resetsOn: null,
      recordSession: (now) => set((state) => withSessionUsed(state, now)),
      markLimitReached: (resetsOn, now) => set(withLimitReached(resetsOn, now)),
      reset: () => set({ month: monthKey(new Date()), used: 0, resetsOn: null }),
    }),
    {
      name: 'ngm.plans',
      version: 4,
      storage: createJSONStorage(() => AsyncStorage),
      partialize: ({ month, used, resetsOn }) => ({ month, used, resetsOn }),
      // Version 3 added the server's reset date. Version 4 is the free trial, which starts
      // afresh for everyone, as the server's count does.
      migrate: (persisted, version) =>
        version < 4
          ? { month: monthKey(new Date()), used: 0, resetsOn: null }
          : { resetsOn: null, ...(persisted as PlanUsage) },
    },
  ),
);

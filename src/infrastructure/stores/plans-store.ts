import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import type { PlansState } from '@/application/ports/state';
import { monthKey, type PlanUsage, withLimitReached, withSessionUsed } from '@/domain/plans/plans';

/** How many free sessions are used this month. A count only, nothing about the sessions. */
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
      version: 3,
      storage: createJSONStorage(() => AsyncStorage),
      partialize: ({ month, used, resetsOn }) => ({ month, used, resetsOn }),
      // Version 3 added the server's reset date, which older saves don't have.
      migrate: (persisted) => ({ resetsOn: null, ...(persisted as PlanUsage) }),
    },
  ),
);

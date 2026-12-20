import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import type { PlansState } from '@/application/ports/state';
import { monthKey, type PlanUsage, withSessionUsed } from '@/domain/plans/plans';

/** How many free sessions are used this month. A count only, nothing about the sessions. */
export const usePlansStore = create<PlansState>()(
  persist(
    (set) => ({
      month: monthKey(new Date()),
      used: 0,
      recordSession: (now) => set((state) => withSessionUsed(state, now)),
      reset: () => set({ month: monthKey(new Date()), used: 0 }),
    }),
    {
      name: 'ngm.plans',
      version: 2,
      storage: createJSONStorage(() => AsyncStorage),
      partialize: ({ month, used }) => ({ month, used }),
      migrate: (persisted) => persisted as PlanUsage,
    },
  ),
);

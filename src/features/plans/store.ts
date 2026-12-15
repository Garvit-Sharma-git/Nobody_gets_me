import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

/** Full sessions free every month, so people feel the whole product before paying. */
export const FREE_SESSIONS_PER_MONTH = 3;

export type PlanId = 'plus-monthly' | 'plus-yearly';

export const PLANS: { id: PlanId; name: string; price: string; detail: string }[] = [
  { id: 'plus-monthly', name: 'Monthly', price: '$5.99', detail: 'a month' },
  { id: 'plus-yearly', name: 'Yearly', price: '$39.99', detail: 'a year, about $3.33 a month' },
];

/** What each plan includes. Saved cards and safety help are never locked. */
export const FREE_INCLUDES = [
  `${FREE_SESSIONS_PER_MONTH} clarity sessions a month`,
  'Your saved cards, always',
  'Help in a crisis, always free',
];
export const PLUS_INCLUDES = ['Unlimited clarity sessions', 'Everything in Free'];

const monthKey = (date: Date) => `${date.getFullYear()}-${date.getMonth() + 1}`;

type PlansState = {
  month: string;
  used: number;
  /** Counts a session once the AI has laid it out. */
  recordSession: (now?: Date) => void;
  reset: () => void;
};

/** How many free sessions are used this month. A count only, nothing about the sessions. */
export const usePlansStore = create<PlansState>()(
  persist(
    (set) => ({
      month: monthKey(new Date()),
      used: 0,
      recordSession: (now = new Date()) =>
        set((state) =>
          state.month === monthKey(now)
            ? { used: state.used + 1 }
            : { month: monthKey(now), used: 1 },
        ),
      reset: () => set({ month: monthKey(new Date()), used: 0 }),
    }),
    {
      name: 'ngm.plans',
      version: 2,
      storage: createJSONStorage(() => AsyncStorage),
      partialize: ({ month, used }) => ({ month, used }),
      migrate: (persisted) => persisted as Pick<PlansState, 'month' | 'used'>,
    },
  ),
);

export function freeSessionsLeft(state: Pick<PlansState, 'month' | 'used'>, now = new Date()) {
  return state.month === monthKey(now)
    ? Math.max(0, FREE_SESSIONS_PER_MONTH - state.used)
    : FREE_SESSIONS_PER_MONTH;
}

/** The first day of next month, when free sessions come back. */
export function nextReset(now = new Date()): Date {
  return new Date(now.getFullYear(), now.getMonth() + 1, 1);
}

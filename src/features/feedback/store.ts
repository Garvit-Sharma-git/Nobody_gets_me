import { create } from 'zustand';
import { persist } from 'zustand/middleware';

import type { FeedbackReason } from '@/features/reflect/types';
import { secureJSONStorage } from '@/lib/secure-json-storage';

/** Where in the app a response was flagged. */
export type FeedbackPlace = 'questions' | 'feelings' | 'sort' | 'perspectives' | 'card' | 'message';

export type Feedback = {
  id: string;
  at: string;
  place: FeedbackPlace;
  reason: FeedbackReason;
  /** Optional words about what went wrong. */
  note: string;
};

type FeedbackState = {
  items: Feedback[];
  add: (feedback: Omit<Feedback, 'id' | 'at'>) => void;
  clear: () => void;
};

/**
 * Flags on unhelpful or unsafe responses, encrypted on this phone. When the backend is
 * connected they're sent, with consent, to help make the AI safer.
 */
export const useFeedbackStore = create<FeedbackState>()(
  persist(
    (set) => ({
      items: [],
      add: (feedback) =>
        set((state) => ({
          items: [
            ...state.items,
            {
              ...feedback,
              id: `f${Date.now().toString(36)}${state.items.length}`,
              at: new Date().toISOString(),
              note: feedback.note.trim(),
            },
          ],
        })),
      clear: () => set({ items: [] }),
    }),
    {
      name: 'ngm.feedback',
      version: 1,
      storage: secureJSONStorage,
      partialize: ({ items }) => ({ items }),
    },
  ),
);

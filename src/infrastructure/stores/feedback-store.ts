import { create } from 'zustand';
import { persist } from 'zustand/middleware';

import type { FeedbackState } from '@/application/ports/state';
import { secureJSONStorage } from '@/infrastructure/storage/secure-json-storage';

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

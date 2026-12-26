import { create } from 'zustand';
import { persist } from 'zustand/middleware';

import type { CardsState } from '@/application/ports/state';
import { placed } from '@/domain/sync/history';
import { secureJSONStorage } from '@/infrastructure/storage/secure-json-storage';
import { migrateReflections } from '@/infrastructure/stores/reflection-migrations';

/** Saved Clarity Cards, encrypted on this phone. Only ever written when the person chooses. */
export const useReflectionsStore = create<CardsState>()(
  persist(
    (set) => ({
      reflections: [],
      add: (reflection) => set((state) => ({ reflections: [reflection, ...state.reflections] })),
      put: (reflection) =>
        set((state) => ({
          reflections: placed(state.reflections, reflection, (item) => item.savedAt),
        })),
      update: (id, changes) =>
        set((state) => ({
          reflections: state.reflections.map((reflection) =>
            reflection.id === id ? { ...reflection, ...changes } : reflection,
          ),
        })),
      addRevisit: (id, revisit, resolved) =>
        set((state) => ({
          reflections: state.reflections.map((reflection) =>
            reflection.id === id
              ? {
                  ...reflection,
                  revisits: [...reflection.revisits, revisit],
                  reminder: null,
                  resolved,
                }
              : reflection,
          ),
        })),
      setReminder: (id, reminder) =>
        set((state) => ({
          reflections: state.reflections.map((reflection) =>
            reflection.id === id ? { ...reflection, reminder } : reflection,
          ),
        })),
      remove: (id) =>
        set((state) => ({ reflections: state.reflections.filter((r) => r.id !== id) })),
      clear: () => set({ reflections: [] }),
    }),
    {
      name: 'ngm.reflections',
      version: 3,
      storage: secureJSONStorage,
      partialize: ({ reflections }) => ({ reflections }),
      migrate: (persisted, version) => ({ reflections: migrateReflections(persisted, version) }),
    },
  ),
);

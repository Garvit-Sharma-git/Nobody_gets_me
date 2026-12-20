import { useSyncExternalStore } from 'react';

type PersistApi = {
  hasHydrated: () => boolean;
  onFinishHydration: (listener: () => void) => () => void;
};

/** True once a persisted zustand store has finished reading from the device. */
export function useHydrated(store: { persist: PersistApi }): boolean {
  return useSyncExternalStore(
    (onChange) => store.persist.onFinishHydration(onChange),
    () => store.persist.hasHydrated(),
  );
}

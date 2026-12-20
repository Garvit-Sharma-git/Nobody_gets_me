import { useSyncExternalStore } from 'react';

import { auth, type AuthUser } from '@/composition/auth';

/** The signed-in person, or null. */
export function useAuthUser(): AuthUser | null {
  return useSyncExternalStore(auth.watch, auth.user, auth.user);
}

/** Whether the saved session has been read yet. */
export function useAuthLoaded(): boolean {
  return useSyncExternalStore(auth.watch, auth.loaded, () => false);
}

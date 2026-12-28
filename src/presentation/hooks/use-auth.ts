import { useSyncExternalStore } from 'react';

import { accountDeletion, type AccountDeletion, auth, type AuthUser } from '@/composition/auth';

/** The signed-in person, or null. */
export function useAuthUser(): AuthUser | null {
  return useSyncExternalStore(auth.watch, auth.user, auth.user);
}

/** Whether the saved session has been read yet. */
export function useAuthLoaded(): boolean {
  return useSyncExternalStore(auth.watch, auth.loaded, () => false);
}

/** How deleting the account is going. */
export function useAccountDeletion(): AccountDeletion {
  return useSyncExternalStore(accountDeletion.watch, accountDeletion.now, accountDeletion.now);
}

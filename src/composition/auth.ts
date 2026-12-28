import type { AuthResult } from '@/application/ports/auth';
import { auth } from '@/composition/account';
import { useOnboardingStore, usePlusRequestStore, usePreferencesStore } from '@/composition/stores';
import {
  clearThisPhone,
  historySync,
  onboarding,
  plusRequest,
  preferenceSync,
} from '@/composition/use-cases';

export { auth } from '@/composition/account';
export type { AuthResult, AuthUser } from '@/application/ports/auth';

/** Runs `take` once this saved store has been read from the phone. */
function whenRead(
  store: typeof useOnboardingStore | typeof usePreferencesStore | typeof usePlusRequestStore,
  take: () => void,
): void {
  if (store.persist.hasHydrated()) {
    take();
  } else {
    const stop = store.persist.onFinishHydration(() => {
      stop();
      take();
    });
  }
}

/**
 * Whenever someone signs in, what their account remembers about setting up fills in what this
 * phone doesn't know, so a finished onboarding stays finished after logging out, on a new phone
 * or after reinstalling, and their settings come along. It runs once per account, after the
 * phone's own copy has been read, and before the screens decide where to go.
 */
let adoptedFor: string | null = null;
let preferencesFor: string | null = null;
function adoptAccount() {
  const user = auth.user();
  if (!user) {
    adoptedFor = null;
    preferencesFor = null;
    preferenceSync.forget();
    return;
  }
  whenRead(useOnboardingStore, () => {
    const current = auth.user();
    if (current?.id === user.id && adoptedFor !== user.id) {
      adoptedFor = user.id;
      onboarding.adopt(current);
    }
  });
  // A request for Plus made before signing up goes to the account now.
  whenRead(usePlusRequestStore, () => {
    if (auth.user()?.id === user.id) {
      void plusRequest.deliver();
    }
  });
  whenRead(usePreferencesStore, () => {
    const current = auth.user();
    if (current?.id === user.id && preferencesFor !== user.id) {
      preferencesFor = user.id;
      preferenceSync.adopt(current);
    }
  });
}
auth.watch(adoptAccount);

/**
 * Logging out clears this phone, so the next person to log in here never sees what was on it.
 * The account keeps how the app was set up and its settings, and, if the person turned it on,
 * their history, encrypted, so logging back in brings it all back.
 */
export async function logOut(): Promise<void> {
  // Syncing stops first, so clearing the phone is never taken for deleting the history.
  const forgotten = historySync.forgetThisPhone();
  // The phone is cleared straight away: telling the server can take a while on a bad connection.
  const signedOut = auth.logOut().catch(() => {});
  clearThisPhone();
  await Promise.all([signedOut, forgotten]);
}

/**
 * Deletes the account on the server, its history first, then everything on this phone. The
 * history goes only once the account is known to be deletable, so nothing is left half done.
 */
export async function deleteAccount(): Promise<AuthResult> {
  const result = await auth.deleteAccount(() => historySync.wipe());
  if (result.ok) {
    await historySync.forgetThisPhone();
    clearThisPhone();
  }
  return result;
}

import type { AuthResult } from '@/application/ports/auth';
import { auth } from '@/composition/account';
import { useOnboardingStore, usePlusRequestStore, usePreferencesStore } from '@/composition/stores';
import {
  clearExportedFiles,
  clearThisPhone,
  finishClearing,
  historySync,
  onboarding,
  plusRequest,
  preferenceSync,
} from '@/composition/use-cases';
import { clearing } from '@/infrastructure/storage/erase';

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
const cleared = finishClearing().catch(() => {});
clearExportedFiles();
function adoptAccount() {
  const user = auth.user();
  if (!user) {
    adoptedFor = null;
    preferencesFor = null;
    preferenceSync.forget();
    return;
  }
  if (user.id === adoptedFor && user.id === preferencesFor) {
    return;
  }
  // From here on, what's saved is this person's, so an old unfinished clearing never touches it.
  void cleared.then(clearing.done);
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
  const erased = clearThisPhone();
  await Promise.all([signedOut, erased, forgotten]);
}

/**
 * How deleting the account is going, for the screens: the one that asked is gone by the time it's
 * done, because nobody is signed in any more.
 */
export type AccountDeletion =
  | 'none'
  | 'working'
  /** The server and this phone both confirmed. */
  | 'deleted'
  /** The account is gone, but this phone couldn't remove everything yet. */
  | 'phone-left';

let deletion: AccountDeletion = 'none';
const deletionListeners = new Set<() => void>();
function setDeletion(next: AccountDeletion) {
  deletion = next;
  deletionListeners.forEach((listener) => listener());
}

export const accountDeletion = {
  now: () => deletion,
  watch: (listener: () => void) => {
    deletionListeners.add(listener);
    return () => {
      deletionListeners.delete(listener);
    };
  },
  /** The person has moved on from the screen that said so. */
  seen: () => {
    if (deletion === 'deleted' || deletion === 'phone-left') {
      setDeletion('none');
    }
  },
};

let deleting: Promise<AuthResult> | null = null;

/**
 * Deletes the account on the server, its history on every device first, then everything on this
 * phone. It counts as deleted only once every part has confirmed; asking again while it's under
 * way joins the same one.
 */
export function deleteAccount(): Promise<AuthResult> {
  deleting ??= (async () => {
    setDeletion('working');
    try {
      const result = await auth.deleteAccount(() => historySync.wipe());
      if (!result.ok) {
        setDeletion('none');
        return result;
      }
      await historySync.forgetThisPhone();
      setDeletion((await clearThisPhone()) ? 'deleted' : 'phone-left');
      return result;
    } catch (error) {
      setDeletion('none');
      throw error;
    } finally {
      deleting = null;
    }
  })();
  return deleting;
}

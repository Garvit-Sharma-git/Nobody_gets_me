import type { AuthResult } from '@/application/ports/auth';
import { auth } from '@/composition/account';
import { useOnboardingStore } from '@/composition/stores';
import {
  clearExportedFiles,
  clearThisPhone,
  finishClearing,
  onboarding,
} from '@/composition/use-cases';
import { clearing } from '@/infrastructure/storage/erase';

export { auth } from '@/composition/account';
export type { AuthResult, AuthUser } from '@/application/ports/auth';

/**
 * Whenever someone signs in, what their account remembers about setting up fills in what this
 * phone doesn't know, so a finished onboarding stays finished after logging out, on a new phone
 * or after reinstalling. It runs once per account, after the phone's own copy has been read, and
 * before the screens decide where to go.
 */
let adoptedFor: string | null = null;
const cleared = finishClearing().catch(() => {});
clearExportedFiles();
function adoptAccount() {
  const user = auth.user();
  if (!user) {
    adoptedFor = null;
    return;
  }
  if (user.id === adoptedFor) {
    return;
  }
  // From here on, what's saved is this person's, so an old unfinished clearing never touches it.
  void cleared.then(clearing.done);
  const take = () => {
    const current = auth.user();
    if (current?.id === user.id && adoptedFor !== user.id) {
      adoptedFor = user.id;
      onboarding.adopt(current);
    }
  };
  if (useOnboardingStore.persist.hasHydrated()) {
    take();
  } else {
    const stop = useOnboardingStore.persist.onFinishHydration(() => {
      stop();
      take();
    });
  }
}
auth.watch(adoptAccount);

/**
 * Saved chats, calls and settings live only on this phone and aren't tied to the account, so
 * logging out clears them: the next person to log in here never sees them. How the app was set up
 * stays with the account, so logging back in doesn't mean starting over.
 */
export async function logOut(): Promise<void> {
  // The phone is cleared straight away: telling the server can take a while on a bad connection.
  const signedOut = auth.logOut().catch(() => {});
  const erased = clearThisPhone();
  await Promise.all([signedOut, erased]);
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
 * Deletes the account on the server, then everything on this phone. It counts as deleted only
 * once every part has confirmed; asking again while it's under way joins the same one.
 */
export function deleteAccount(): Promise<AuthResult> {
  deleting ??= (async () => {
    setDeletion('working');
    try {
      const result = await auth.deleteAccount();
      setDeletion(!result.ok ? 'none' : (await clearThisPhone()) ? 'deleted' : 'phone-left');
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

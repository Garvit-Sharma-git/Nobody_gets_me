import type { AuthResult } from '@/application/ports/auth';
import { auth } from '@/composition/account';
import { useOnboardingStore } from '@/composition/stores';
import { clearThisPhone, onboarding } from '@/composition/use-cases';

export { auth } from '@/composition/account';
export type { AuthResult, AuthUser } from '@/application/ports/auth';

/**
 * Whenever someone signs in, what their account remembers about setting up fills in what this
 * phone doesn't know, so a finished onboarding stays finished after logging out, on a new phone
 * or after reinstalling. It runs once per account, after the phone's own copy has been read, and
 * before the screens decide where to go.
 */
let adoptedFor: string | null = null;
function adoptAccount() {
  const user = auth.user();
  if (!user) {
    adoptedFor = null;
    return;
  }
  if (user.id === adoptedFor) {
    return;
  }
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
  clearThisPhone();
  await signedOut;
}

/** Deletes the account on the server, then everything on this phone. */
export async function deleteAccount(): Promise<AuthResult> {
  const result = await auth.deleteAccount();
  if (result.ok) {
    clearThisPhone();
  }
  return result;
}

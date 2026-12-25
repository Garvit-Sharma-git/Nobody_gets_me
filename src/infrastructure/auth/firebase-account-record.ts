import { setDoc } from 'firebase/firestore';

import type { AccountRecord } from '@/application/ports/account-record';
import { CLEARED_SETUP, storedChanges } from '@/infrastructure/auth/account-setup';
import { profile } from '@/infrastructure/auth/firebase-auth';
import { requireFirebase } from '@/infrastructure/backend/firebase';

/**
 * How long to wait for Firestore to confirm a write. Offline, its promise would wait for a
 * connection; past this, the write counts as failed and the screen offers to try again. Firestore
 * still sends it later, in order, and since every write states the whole value, that's harmless.
 */
export const CONFIRM_WITHIN_MS = 12_000;

function confirmed<T>(write: Promise<T>): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('unconfirmed')), CONFIRM_WITHIN_MS);
    write.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (error: unknown) => {
        clearTimeout(timer);
        reject(error);
      },
    );
  });
}

/** Writes to the signed-in account's own `users/{uid}` record, which only it may change. */
async function merge(changes: Record<string, unknown>): Promise<void> {
  const user = requireFirebase().auth.currentUser;
  if (!user) {
    throw new Error('not signed in');
  }
  if (Object.keys(changes).length === 0) {
    return;
  }
  await confirmed(setDoc(profile(user.uid), changes, { merge: true }));
}

/** The account's record in Firestore. `firestore.rules` checks every field. */
export const firebaseAccountRecord: AccountRecord = {
  save: (changes) => merge(storedChanges(changes)),
  clearSetup: () => merge(CLEARED_SETUP),
};

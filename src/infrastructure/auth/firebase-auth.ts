import {
  createUserWithEmailAndPassword,
  deleteUser,
  onAuthStateChanged,
  reload,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut,
  type User,
} from 'firebase/auth';
import { deleteDoc, doc, getDoc, setDoc } from 'firebase/firestore';

import type { AuthResult, AuthService } from '@/application/ports/auth';
import type { AuthError } from '@/domain/account/account';
import { callWorker } from '@/infrastructure/ai/remote-engine';
import {
  forgetGoogle,
  googleReauthenticate,
  googleSignIn,
} from '@/infrastructure/auth/google-credential';
import {
  adultOf,
  preferencesOf,
  setupOf,
  type StoredRecord,
} from '@/infrastructure/auth/account-setup';
import { createSessionCell } from '@/infrastructure/auth/session-cell';
import { env } from '@/infrastructure/backend/env';
import { requireFirebase } from '@/infrastructure/backend/firebase';

/** Firebase's error codes, in the app's words. Anything unexpected is "unknown". */
export function authErrorOf(error: unknown): AuthError {
  const code = (error as { code?: string } | null)?.code ?? '';
  // The code only, never a message: during development it says which step failed.
  if (__DEV__ && code) {
    console.warn(`Firebase Auth: ${code}`);
  }
  switch (code) {
    case 'auth/invalid-email':
      return 'invalid-email';
    case 'auth/weak-password':
    case 'auth/password-does-not-meet-requirements':
      return 'weak-password';
    case 'auth/email-already-in-use':
    case 'auth/account-exists-with-different-credential':
      return 'email-taken';
    case 'auth/invalid-credential':
    case 'auth/invalid-login-credentials':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
    case 'auth/user-disabled':
      return 'wrong-details';
    case 'auth/too-many-requests':
      return 'too-many-tries';
    case 'auth/network-request-failed':
      return 'offline';
    case 'auth/requires-recent-login':
      return 'needs-recent-login';
  }
  return 'unknown';
}

const failed = (error: unknown): AuthResult => ({ ok: false, error: authErrorOf(error) });
const OK: AuthResult = { ok: true };

/** Email accounts count once confirmed; Google confirms the email itself. */
const isConfirmed = (user: User) =>
  user.emailVerified || user.providerData.some((info) => info.providerId !== 'password');

/**
 * The account's own record: when it confirmed being 18 or older (never the birthday), and how the
 * app was set up. Never anything the person writes.
 */
export const profile = (uid: string) => doc(requireFirebase().db, 'users', uid);

/**
 * The record, read once as the person signs in, and whether it's known not to exist. Offline, say,
 * it's as if there were none, but never counts as missing: an account is only ever treated as
 * new when Firestore says so.
 */
async function readRecord(uid: string): Promise<{ record?: StoredRecord; missing: boolean }> {
  try {
    const saved = await getDoc(profile(uid));
    return { record: saved.data() as StoredRecord | undefined, missing: !saved.exists() };
  } catch {
    // Onboarding asks for the age again rather than guessing, and goes on from this phone.
    return { missing: false };
  }
}

/** An account made this long ago at most, with no record, counts as one this sign-in made. */
const NEW_ACCOUNT_MS = 30 * 60 * 1000;

const madeJustNow = (user: User) =>
  Date.now() - Date.parse(user.metadata.creationTime ?? '') < NEW_ACCOUNT_MS;

/** Written once, when the account is made. The Firestore rules refuse any later change to it. */
async function rememberAdult(uid: string, adultConfirmedAt: string): Promise<void> {
  try {
    if (!(await getDoc(profile(uid))).exists()) {
      await setDoc(profile(uid), { adultConfirmedAt });
    }
  } catch {
    // Not fatal: onboarding asks again if the account doesn't say.
  }
}

/** Firebase deletes an account only soon after a log-in; this checks first, to stay well inside. */
const RECENT_LOGIN_MS = 4 * 60 * 1000;

const cell = createSessionCell();
let loading: Promise<void> | null = null;
/** Each change of account gets a number, so a slow profile read can't overwrite a newer one. */
let latest = 0;

async function publish(user: User | null): Promise<void> {
  const turn = ++latest;
  if (!user) {
    cell.set(null);
  } else if (!isConfirmed(user)) {
    cell.set(null, user.email);
  } else {
    const { record, missing } = await readRecord(user.uid);
    if (turn !== latest) {
      return;
    }
    cell.set({
      id: user.uid,
      email: user.email ?? '',
      adultConfirmedAt: adultOf(record),
      setup: setupOf(record),
      preferences: preferencesOf(record),
      newAccount: missing && madeJustNow(user),
    });
  }
  cell.markLoaded();
}

/** Real accounts, through Firebase Auth. On phones the session lives in the encrypted storage. */
export const firebaseAuth: AuthService = {
  kind: 'firebase',
  loaded: cell.loaded,
  user: cell.user,
  pendingEmail: cell.pending,
  watch: cell.watch,

  load() {
    loading ??= new Promise<void>((resolve) => {
      const { auth } = requireFirebase();
      let first = true;
      onAuthStateChanged(auth, (user) => {
        void publish(user).finally(() => {
          if (first) {
            first = false;
            resolve();
          }
        });
      });
    });
    return loading;
  },

  async signUp(email, password, adultConfirmedAt) {
    try {
      const { auth } = requireFirebase();
      const { user } = await createUserWithEmailAndPassword(auth, email, password);
      await rememberAdult(user.uid, adultConfirmedAt);
      await sendEmailVerification(user);
      return { ok: true, needsConfirmation: !user.emailVerified };
    } catch (error) {
      return { ok: false, error: authErrorOf(error) };
    }
  },

  async resendConfirmation() {
    try {
      const user = requireFirebase().auth.currentUser;
      if (!user) {
        return { ok: false, error: 'unknown' };
      }
      await sendEmailVerification(user);
      return OK;
    } catch (error) {
      return failed(error);
    }
  },

  async checkConfirmation() {
    try {
      const user = requireFirebase().auth.currentUser;
      if (!user) {
        return { ok: false, error: 'unknown' };
      }
      await reload(user);
      if (!user.emailVerified) {
        return { ok: false, error: 'email-not-confirmed' };
      }
      // A fresh token carries the confirmed email to Firestore and the functions.
      await user.getIdToken(true);
      await publish(user);
      return OK;
    } catch (error) {
      return failed(error);
    }
  },

  async logIn(email, password) {
    try {
      const { user } = await signInWithEmailAndPassword(requireFirebase().auth, email, password);
      return isConfirmed(user) ? OK : { ok: false, error: 'email-not-confirmed' };
    } catch (error) {
      return failed(error);
    }
  },

  async continueWithGoogle(adultConfirmedAt) {
    try {
      const { auth } = requireFirebase();
      const outcome = await googleSignIn(auth, env.googleWebClientId);
      if (outcome === 'cancelled') {
        return { ok: false, error: 'cancelled' };
      }
      if (outcome === 'unavailable') {
        return { ok: false, error: 'google-unavailable' };
      }
      const user = auth.currentUser;
      // A new account remembers the age step, so the person isn't asked again later.
      if (user && adultConfirmedAt) {
        await rememberAdult(user.uid, adultConfirmedAt);
        await publish(user);
      }
      return OK;
    } catch (error) {
      return failed(error);
    }
  },

  async sendPasswordReset(email) {
    try {
      await sendPasswordResetEmail(requireFirebase().auth, email);
      return OK;
    } catch (error) {
      // Whether an account exists is never revealed.
      return (error as { code?: string }).code === 'auth/user-not-found' ? OK : failed(error);
    }
  },

  async logOut() {
    // Signed out on this phone at once; Firebase's own notice can come a moment later.
    latest += 1;
    cell.set(null);
    await forgetGoogle();
    await signOut(requireFirebase().auth);
  },

  async discardNewAccount() {
    const { auth } = requireFirebase();
    const user = auth.currentUser;
    let deleted = false;
    let problem: AuthError | null = null;
    // Only an account this sign-in made, which has no record; an established one never is.
    if (user && cell.user()?.newAccount) {
      try {
        await deleteUser(user);
        deleted = true;
      } catch (error) {
        problem = authErrorOf(error);
      }
      if (!deleted && problem === 'needs-recent-login') {
        try {
          if ((await googleReauthenticate(user, env.googleWebClientId)) === 'reauthenticated') {
            await deleteUser(user);
            deleted = true;
          }
        } catch (error) {
          problem = authErrorOf(error);
        }
      }
      if (!deleted) {
        // The kind of problem only: nothing about the person, and never their age.
        console.warn(JSON.stringify({ what: 'new account not deleted', problem }));
      }
    }
    latest += 1;
    cell.set(null);
    await forgetGoogle();
    await signOut(auth).catch(() => {});
    return deleted ? 'deleted' : 'not-deleted';
  },

  async deleteAccount(first) {
    try {
      const { auth } = requireFirebase();
      const user = auth.currentUser;
      if (!user) {
        return { ok: false, error: 'unknown' };
      }
      // Checked before anything is deleted, so nothing is left half done.
      const lastLogIn = Date.parse(user.metadata.lastSignInTime ?? '');
      if (!(Date.now() - lastLogIn < RECENT_LOGIN_MS)) {
        return { ok: false, error: 'needs-recent-login' };
      }
      await first?.();
      // The free-session counts on the AI Worker, if it's set up. They're only numbers, so the
      // account is deleted even if the Worker can't be reached.
      await callWorker('/forget', {}).catch(() => null);
      await deleteDoc(profile(user.uid));
      await deleteUser(user);
      latest += 1;
      cell.set(null);
      await forgetGoogle();
      return OK;
    } catch (error) {
      return failed(error);
    }
  },
};

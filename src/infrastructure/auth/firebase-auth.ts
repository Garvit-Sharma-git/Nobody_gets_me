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
  blockedOf,
  preferencesOf,
  setupOf,
  type StoredRecord,
} from '@/infrastructure/auth/account-setup';
import { createSessionCell } from '@/infrastructure/auth/session-cell';
import { attempt, TookTooLong } from '@/infrastructure/backend/attempt';
import { env } from '@/infrastructure/backend/env';
import { requireFirebase } from '@/infrastructure/backend/firebase';

/** Firebase's error codes, in the app's words. Anything unexpected is "unknown". */
export function authErrorOf(error: unknown): AuthError {
  if (error instanceof TookTooLong) {
    return 'offline';
  }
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

/** A failure a second try could get past: the connection, or a server having a moment. */
const canPass = (error: unknown) =>
  [
    'auth/network-request-failed',
    'auth/internal-error',
    'unavailable',
    'aborted',
    'internal',
  ].includes((error as { code?: string } | null)?.code ?? '');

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

/**
 * The age step's outcome from signing up, until the email is confirmed: the Firestore rules let an
 * account write nothing before that. It's on the phone too, so if the app closes in between, the
 * next sign-in sends it (`adopt` in application/onboarding).
 */
let signedUp: { uid: string; adultConfirmedAt: string } | null = null;

/**
 * Firestore and the AI Worker go by what the ID token says, and a token from before the email was
 * confirmed goes on saying it isn't for up to an hour. Someone who confirms and simply opens the
 * app again would be refused, so a token that's behind is replaced first.
 */
async function catchUpToken(user: User): Promise<void> {
  try {
    if (user.emailVerified && (await user.getIdTokenResult()).claims.email_verified !== true) {
      await user.getIdToken(true);
    }
  } catch {
    // Offline, say: the record then can't be read either, which readRecord handles.
  }
}

/** Written once, for a new account. The Firestore rules refuse any later change to it. */
async function rememberAdult(uid: string, adultConfirmedAt: string): Promise<void> {
  try {
    if (!(await getDoc(profile(uid))).exists()) {
      await setDoc(profile(uid), { adultConfirmedAt });
    }
  } catch {
    // Not fatal: onboarding asks again if the account doesn't say.
  }
}

/**
 * For an under-18 account that couldn't be deleted: its record says so, so signing in to it again,
 * even with the browser's storage cleared, finds the app closed.
 */
async function rememberBlocked(uid: string): Promise<void> {
  try {
    await attempt(
      () => setDoc(profile(uid), { ageBlockedAt: new Date().toISOString() }, { merge: true }),
      { canPass },
    );
  } catch {
    // Its age step asks again: the account has no outcome, so the AI Worker refuses it either way.
  }
}

/**
 * The counts the AI Worker keeps for this account, deleted. Only a clear yes from the Worker
 * counts. A build with no Worker has nothing to delete there.
 */
async function forgetCounts(): Promise<void> {
  if (!env.aiUrl) {
    return;
  }
  await attempt(
    async () => {
      const response = await callWorker('/forget', {}).catch((error: unknown) => {
        // A dropped connection is a plain TypeError; Firebase's own errors keep their code.
        throw (error as { code?: string }).code ? error : { code: 'auth/network-request-failed' };
      });
      if (!response.ok) {
        const passing = response.status >= 500 || response.status === 429;
        throw { code: passing ? 'unavailable' : 'refused' };
      }
    },
    { canPass },
  );
}

/** Deletes the sign-in itself. An earlier try whose answer got lost counts as done. */
async function deleteSignIn(user: User): Promise<void> {
  let tries = 0;
  await attempt(
    async () => {
      tries += 1;
      try {
        await deleteUser(user);
      } catch (error) {
        if (!(tries > 1 && (error as { code?: string }).code === 'auth/user-not-found')) {
          throw error;
        }
      }
    },
    { canPass },
  );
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
    await catchUpToken(user);
    if (turn !== latest) {
      return;
    }
    const { record, missing } = await readRecord(user.uid);
    if (turn !== latest) {
      return;
    }
    cell.set({
      id: user.uid,
      email: user.email ?? '',
      adultConfirmedAt: adultOf(record),
      ageBlockedAt: blockedOf(record),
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
      signedUp = { uid: user.uid, adultConfirmedAt };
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
      if (signedUp?.uid === user.uid) {
        await rememberAdult(user.uid, signedUp.adultConfirmedAt);
        signedUp = null;
      }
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
        await deleteSignIn(user);
        deleted = true;
      } catch (error) {
        problem = authErrorOf(error);
      }
      if (!deleted && problem === 'needs-recent-login') {
        try {
          if ((await googleReauthenticate(user, env.googleWebClientId)) === 'reauthenticated') {
            await deleteSignIn(user);
            deleted = true;
          }
        } catch (error) {
          problem = authErrorOf(error);
        }
      }
      if (!deleted) {
        // The kind of problem only: nothing about the person, and never their age.
        console.warn(JSON.stringify({ what: 'new account not deleted', problem }));
        await rememberBlocked(user.uid);
      }
    }
    latest += 1;
    cell.set(null);
    await forgetGoogle();
    await signOut(auth).catch(() => {});
    return deleted ? 'deleted' : 'not-deleted';
  },

  async deleteAccount(first) {
    let begun = false;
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
      // Each step has to be confirmed before the next, and each can be repeated, so deleting again
      // after a failure picks up whatever is left. The AI Worker goes first, so if it can't be
      // reached nothing at all is deleted; then the history on every device, then the record; the
      // sign-in goes last, because the others need it: while it's there, the person can always
      // finish.
      await forgetCounts();
      begun = true;
      if (first) {
        await attempt(first, { canPass });
      }
      await attempt(() => deleteDoc(profile(user.uid)), { canPass });
      await deleteSignIn(user);
      latest += 1;
      cell.set(null);
      await forgetGoogle().catch(() => {});
      return OK;
    } catch (error) {
      const problem = authErrorOf(error);
      return {
        ok: false,
        error: begun && problem !== 'needs-recent-login' ? 'delete-unfinished' : problem,
      };
    }
  },
};

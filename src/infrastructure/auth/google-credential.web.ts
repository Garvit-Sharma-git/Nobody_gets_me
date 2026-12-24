import {
  type Auth,
  GoogleAuthProvider,
  reauthenticateWithPopup,
  signInWithPopup,
  type User,
} from 'firebase/auth';

/** Google sign-in in a browser: Google's own window, over this page. */
export async function googleSignIn(
  auth: Auth,
  _webClientId: string | null,
): Promise<'signed-in' | 'cancelled' | 'unavailable'> {
  try {
    await signInWithPopup(auth, new GoogleAuthProvider());
    return 'signed-in';
  } catch (error) {
    const code = (error as { code?: string }).code;
    if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
      return 'cancelled';
    }
    if (code === 'auth/popup-blocked') {
      return 'unavailable';
    }
    throw error;
  }
}

/** Google again, in its own window, for an account Firebase will only delete after a fresh sign-in. */
export async function googleReauthenticate(
  user: User,
  _webClientId: string | null,
): Promise<'reauthenticated' | 'cancelled' | 'unavailable'> {
  try {
    await reauthenticateWithPopup(user, new GoogleAuthProvider());
    return 'reauthenticated';
  } catch (error) {
    const code = (error as { code?: string }).code;
    if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
      return 'cancelled';
    }
    if (code === 'auth/popup-blocked') {
      return 'unavailable';
    }
    throw error;
  }
}

export async function forgetGoogle(): Promise<void> {
  // The browser keeps no separate Google session for the app.
}

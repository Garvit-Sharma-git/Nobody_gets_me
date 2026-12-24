import {
  type Auth,
  GoogleAuthProvider,
  reauthenticateWithCredential,
  signInWithCredential,
  type User,
} from 'firebase/auth';

let configured = false;

/**
 * Google sign-in on a phone: the native Google sheet, then Firebase with its ID token. The
 * native module only exists in a development or store build, so it's loaded when first needed;
 * in Expo Go this fails cleanly instead of crashing the app at launch.
 */
export async function googleSignIn(
  auth: Auth,
  webClientId: string | null,
): Promise<'signed-in' | 'cancelled' | 'unavailable'> {
  let google: typeof import('@react-native-google-signin/google-signin');
  try {
    google = await import('@react-native-google-signin/google-signin');
  } catch {
    return 'unavailable';
  }
  const { GoogleSignin, isErrorWithCode, isSuccessResponse, statusCodes } = google;
  if (!configured) {
    GoogleSignin.configure({ webClientId: webClientId ?? undefined });
    configured = true;
  }
  try {
    await GoogleSignin.hasPlayServices();
    const response = await GoogleSignin.signIn();
    if (!isSuccessResponse(response) || !response.data.idToken) {
      return 'cancelled';
    }
    await signInWithCredential(auth, GoogleAuthProvider.credential(response.data.idToken));
    return 'signed-in';
  } catch (error) {
    if (isErrorWithCode(error) && error.code === statusCodes.IN_PROGRESS) {
      return 'cancelled';
    }
    if (isErrorWithCode(error) && error.code === statusCodes.PLAY_SERVICES_NOT_AVAILABLE) {
      return 'unavailable';
    }
    throw error;
  }
}

/**
 * Google again, for an account Firebase will only delete after a fresh sign-in: the same native
 * sheet, then Firebase checks it's the same person.
 */
export async function googleReauthenticate(
  user: User,
  webClientId: string | null,
): Promise<'reauthenticated' | 'cancelled' | 'unavailable'> {
  let google: typeof import('@react-native-google-signin/google-signin');
  try {
    google = await import('@react-native-google-signin/google-signin');
  } catch {
    return 'unavailable';
  }
  const { GoogleSignin, isSuccessResponse } = google;
  if (!configured) {
    GoogleSignin.configure({ webClientId: webClientId ?? undefined });
    configured = true;
  }
  const response = await GoogleSignin.signIn();
  if (!isSuccessResponse(response) || !response.data.idToken) {
    return 'cancelled';
  }
  await reauthenticateWithCredential(user, GoogleAuthProvider.credential(response.data.idToken));
  return 'reauthenticated';
}

/** So the next Google sign-in asks which account, instead of reusing the last one. */
export async function forgetGoogle(): Promise<void> {
  try {
    const { GoogleSignin } = await import('@react-native-google-signin/google-signin');
    await GoogleSignin.signOut();
  } catch {
    // Never signed in with Google, or the module isn't in this build.
  }
}

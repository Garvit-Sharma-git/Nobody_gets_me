import type { AuthResult, AuthService } from '@/application/ports/auth';
import { deleteEverything } from '@/composition/use-cases';
import { demoAuth } from '@/infrastructure/auth/demo-auth';
import { firebaseAuth } from '@/infrastructure/auth/firebase-auth';
import { isFirebaseConfigured } from '@/infrastructure/backend/env';

/** Real accounts once Firebase is configured; until then, a clearly labelled demo. */
export const auth: AuthService = isFirebaseConfigured ? firebaseAuth : demoAuth;

export type { AuthResult, AuthUser } from '@/application/ports/auth';

/**
 * Saved chats, calls and settings live only on this phone and aren't tied to the account, so
 * logging out clears them: the next person to log in here never sees them.
 */
export async function logOut(): Promise<void> {
  // The phone is cleared straight away: telling the server can take a while on a bad connection.
  const signedOut = auth.logOut().catch(() => {});
  deleteEverything();
  await signedOut;
}

/** Deletes the account on the server, then everything on this phone. */
export async function deleteAccount(): Promise<AuthResult> {
  const result = await auth.deleteAccount();
  if (result.ok) {
    deleteEverything();
  }
  return result;
}

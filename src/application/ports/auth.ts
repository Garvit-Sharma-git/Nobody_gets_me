import type { AuthError } from '@/domain/account/account';

/** The signed-in person, as the app needs to know them. */
export type AuthUser = {
  id: string;
  email: string;
  /** When they confirmed they're 18 or older, at sign-up. Kept with the account. */
  adultConfirmedAt: string | null;
};

export type AuthResult = { ok: true } | { ok: false; error: AuthError };

/**
 * Accounts: sign up with an email and password, confirm the email with a code, log in, reset a
 * forgotten password with a code, log out, and delete the account. The session is kept only in
 * the phone's encrypted storage.
 */
export interface AuthService {
  /** "demo" when no backend is configured: nothing leaves the phone and any details work. */
  readonly kind: 'supabase' | 'demo';
  /** Reads the saved session. Until it's done, `loaded()` is false. */
  load(): Promise<void>;
  loaded(): boolean;
  user(): AuthUser | null;
  /** Calls `listener` whenever the signed-in person changes. Returns a way to stop. */
  watch(listener: () => void): () => void;

  /** `needsCode` is true when the email must be confirmed with a code before logging in. */
  signUp(
    email: string,
    password: string,
    adultConfirmedAt: string,
  ): Promise<{ ok: true; needsCode: boolean } | { ok: false; error: AuthError }>;
  confirmSignUp(email: string, code: string): Promise<AuthResult>;
  resendSignUpCode(email: string): Promise<AuthResult>;
  logIn(email: string, password: string): Promise<AuthResult>;
  /**
   * Signs up or logs in with Google, in a secure browser window. `adultConfirmedAt` is saved to
   * a new account, from the age step; logging in from elsewhere passes null.
   */
  continueWithGoogle(adultConfirmedAt: string | null): Promise<AuthResult>;
  /** Finishes a Google sign-in from the link it returns to. Safe to call twice with one link. */
  completeRedirect(url: string): Promise<AuthResult>;
  sendResetCode(email: string): Promise<AuthResult>;
  resetPassword(email: string, code: string, password: string): Promise<AuthResult>;
  logOut(): Promise<void>;
  /** Deletes the account on the server, then logs out. */
  deleteAccount(): Promise<AuthResult>;
}

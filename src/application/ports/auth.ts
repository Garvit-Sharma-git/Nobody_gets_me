import type { AuthError } from '@/domain/account/account';
import type { AccountSetup } from '@/domain/onboarding/types';
import type { SyncedPreferences } from '@/domain/preferences/preferences';

/** The signed-in person, as the app needs to know them. */
export type AuthUser = {
  id: string;
  email: string;
  /** When they confirmed they're 18 or older, at sign-up. Kept with the account. */
  adultConfirmedAt: string | null;
  /**
   * When this account's age step said under 18. Kept with the account, so the app stays closed to
   * it on any phone or browser. Never set beside `adultConfirmedAt`.
   */
  ageBlockedAt: string | null;
  /**
   * How they set the app up, as their account remembers it, read once when they sign in. Null
   * when the account has nothing yet, or it couldn't be read.
   */
  setup: AccountSetup | null;
  /** The settings the account keeps for every device, read with `setup`. Null when it has none. */
  preferences?: SyncedPreferences | null;
  /**
   * This sign-in just made the account (with Google, from the log-in screen), and it has no record
   * yet. Only such an account is deleted if its age step says under 18; an established one never
   * is by itself.
   */
  newAccount: boolean;
};

export type AuthResult = { ok: true } | { ok: false; error: AuthError };

/**
 * Accounts: sign up with an email and password and confirm the email from a link, or use
 * Google; log in; reset a forgotten password from a link; log out; and delete the account. On
 * phones the session is kept only in the encrypted storage.
 *
 * Someone who has signed up but not yet confirmed their email isn't signed in: `user()` stays
 * null, and `pendingEmail()` says who's waiting.
 */
export interface AuthService {
  /** "demo" when no backend is configured: nothing leaves the phone and any details work. */
  readonly kind: 'firebase' | 'demo';
  /** Reads the saved session. Until it's done, `loaded()` is false. */
  load(): Promise<void>;
  loaded(): boolean;
  user(): AuthUser | null;
  /** The email of an account that's waiting for its confirmation link, if any. */
  pendingEmail(): string | null;
  /** Calls `listener` whenever the signed-in person changes. Returns a way to stop. */
  watch(listener: () => void): () => void;

  /** `needsConfirmation` is true when the email must be confirmed from a link first. */
  signUp(
    email: string,
    password: string,
    adultConfirmedAt: string,
  ): Promise<{ ok: true; needsConfirmation: boolean } | { ok: false; error: AuthError }>;
  /** Sends the confirmation link again, to the account that's waiting. */
  resendConfirmation(): Promise<AuthResult>;
  /** Checks whether the waiting account has been confirmed; if so, it's now signed in. */
  checkConfirmation(): Promise<AuthResult>;
  /** A password log-in. An email that was never confirmed fails with "email-not-confirmed". */
  logIn(email: string, password: string): Promise<AuthResult>;
  /**
   * Signs up or logs in with Google. `adultConfirmedAt` is saved to a new account, from the age
   * step; logging in from elsewhere passes null.
   */
  continueWithGoogle(adultConfirmedAt: string | null): Promise<AuthResult>;
  /** Emails a link to set a new password. Says nothing about whether the account exists. */
  sendPasswordReset(email: string): Promise<AuthResult>;
  logOut(): Promise<void>;
  /**
   * Deletes the account on the server, then logs out. `first` runs once the account is known to
   * be deletable and before anything else is, such as removing its history; if it fails, nothing
   * more is deleted.
   */
  deleteAccount(first?: () => Promise<void>): Promise<AuthResult>;
  /**
   * For a new account whose age step said under 18: deletes it, asking Google again once if
   * Firebase wants a fresh sign-in, then signs out either way. Says whether it was deleted; only a
   * "deleted" means it's gone.
   */
  discardNewAccount(): Promise<'deleted' | 'not-deleted'>;
}

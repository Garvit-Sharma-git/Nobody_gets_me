import type { Session } from '@supabase/supabase-js';
import * as Linking from 'expo-linking';
import * as WebBrowser from 'expo-web-browser';

import type { AuthResult, AuthService, AuthUser } from '@/application/ports/auth';
import type { AuthError } from '@/domain/account/account';
import { createSessionCell } from '@/infrastructure/auth/session-cell';
import { requireSupabase } from '@/infrastructure/backend/supabase';

const toUser = (session: Session | null): AuthUser | null =>
  session
    ? {
        id: session.user.id,
        email: session.user.email ?? '',
        adultConfirmedAt:
          typeof session.user.user_metadata?.adult_confirmed_at === 'string'
            ? session.user.user_metadata.adult_confirmed_at
            : null,
      }
    : null;

/** Supabase's error codes, in the app's words. Anything unexpected is "unknown". */
export function authErrorOf(error: unknown): AuthError {
  const { code, name, status } = (error ?? {}) as { code?: string; name?: string; status?: number };
  if (name === 'AuthRetryableFetchError' || name === 'FunctionsFetchError' || status === 0) {
    return 'offline';
  }
  switch (code) {
    case 'invalid_credentials':
      return 'wrong-details';
    case 'email_not_confirmed':
      return 'email-not-confirmed';
    case 'user_already_exists':
    case 'email_exists':
      return 'email-taken';
    case 'weak_password':
      return 'weak-password';
    case 'email_address_invalid':
    case 'validation_failed':
      return 'invalid-email';
    case 'otp_expired':
    case 'otp_disabled':
      return 'invalid-code';
    case 'over_email_send_rate_limit':
    case 'over_request_rate_limit':
      return 'too-many-tries';
  }
  return status === 429 ? 'too-many-tries' : 'unknown';
}

const failed = (error: unknown): AuthResult => ({ ok: false, error: authErrorOf(error) });
const OK: AuthResult = { ok: true };

const cell = createSessionCell();
let loading: Promise<void> | null = null;

/**
 * While a new password is being saved. The code alone already signs the person in, and showing
 * that early would take the screen away before they know whether the password was kept.
 */
let resetting = false;
/** The email and code already accepted. A code works once, so a retry mustn't send it again. */
let acceptedCode: string | null = null;

/** Where Google sends the person back to: the app's own link, or this site on the web. */
const redirectUrl = () => Linking.createURL('auth/callback');

/**
 * A returned code can arrive twice on Android, once to the browser window and once as a link
 * that opens the app, so each code is swapped only once.
 */
const exchanges = new Map<string, Promise<AuthResult>>();

function exchange(url: string): Promise<AuthResult> {
  const { queryParams } = Linking.parse(url);
  const code = typeof queryParams?.code === 'string' ? queryParams.code : null;
  if (!code) {
    return Promise.resolve(
      queryParams?.error === 'access_denied' ? { ok: false, error: 'cancelled' } : failed(null),
    );
  }
  let pending = exchanges.get(code);
  if (!pending) {
    pending = requireSupabase()
      .auth.exchangeCodeForSession(code)
      .then(({ error }) => (error ? failed(error) : OK))
      .catch(failed)
      .then((result) => {
        if (!result.ok && result.error === 'offline') {
          // The code was never used, so it can be tried again.
          exchanges.delete(code);
        }
        return result;
      });
    exchanges.set(code, pending);
  }
  return pending;
}

/** Real accounts, through Supabase Auth. The session lives in the phone's encrypted storage. */
export const supabaseAuth: AuthService = {
  kind: 'supabase',
  loaded: cell.loaded,
  user: cell.user,
  watch: cell.watch,

  load() {
    loading ??= (async () => {
      const supabase = requireSupabase();
      supabase.auth.onAuthStateChange((_event, session) => {
        if (!resetting) {
          cell.set(toUser(session));
        }
      });
      try {
        const { data } = await supabase.auth.getSession();
        cell.set(toUser(data.session));
      } catch {
        // The saved session can't be read right now, so the person logs in again.
        cell.set(null);
      } finally {
        cell.markLoaded();
      }
    })();
    return loading;
  },

  async signUp(email, password, adultConfirmedAt) {
    try {
      const { data, error } = await requireSupabase().auth.signUp({
        email,
        password,
        options: { data: { adult_confirmed_at: adultConfirmedAt } },
      });
      if (error) {
        return { ok: false, error: authErrorOf(error) };
      }
      // With email confirmation on, an email that already has an account comes back with no
      // identities instead of an error.
      if (data.user && data.user.identities?.length === 0) {
        return { ok: false, error: 'email-taken' };
      }
      return { ok: true, needsCode: data.session === null };
    } catch (error) {
      return { ok: false, error: authErrorOf(error) };
    }
  },

  async confirmSignUp(email, code) {
    try {
      const { error } = await requireSupabase().auth.verifyOtp({
        email,
        token: code,
        type: 'email',
      });
      return error ? failed(error) : OK;
    } catch (error) {
      return failed(error);
    }
  },

  async resendSignUpCode(email) {
    try {
      const { error } = await requireSupabase().auth.resend({ type: 'signup', email });
      return error ? failed(error) : OK;
    } catch (error) {
      return failed(error);
    }
  },

  async logIn(email, password) {
    try {
      const { error } = await requireSupabase().auth.signInWithPassword({ email, password });
      return error ? failed(error) : OK;
    } catch (error) {
      return failed(error);
    }
  },

  async continueWithGoogle(adultConfirmedAt) {
    try {
      const supabase = requireSupabase();
      const redirectTo = redirectUrl();
      const { data, error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: { redirectTo, skipBrowserRedirect: true },
      });
      if (error || !data.url) {
        return failed(error);
      }
      const opened = await WebBrowser.openAuthSessionAsync(data.url, redirectTo);
      if (opened.type !== 'success') {
        return { ok: false, error: 'cancelled' };
      }
      const result = await exchange(opened.url);
      // A new account remembers the age step, so the person isn't asked again later.
      if (result.ok && adultConfirmedAt && !cell.user()?.adultConfirmedAt) {
        // They're signed in either way; at worst onboarding asks again.
        await supabase.auth
          .updateUser({ data: { adult_confirmed_at: adultConfirmedAt } })
          .catch(() => {});
      }
      return result;
    } catch (error) {
      return failed(error);
    }
  },

  completeRedirect: (url) => exchange(url),

  async sendResetCode(email) {
    try {
      const { error } = await requireSupabase().auth.resetPasswordForEmail(email);
      return error ? failed(error) : OK;
    } catch (error) {
      return failed(error);
    }
  },

  async resetPassword(email, code, password) {
    resetting = true;
    try {
      const supabase = requireSupabase();
      if (acceptedCode !== `${email} ${code}`) {
        const verified = await supabase.auth.verifyOtp({ email, token: code, type: 'recovery' });
        if (verified.error) {
          return failed(verified.error);
        }
        acceptedCode = `${email} ${code}`;
      }
      const { error } = await supabase.auth.updateUser({ password });
      // "The same as before" means it's already the password they just typed.
      if (error && error.code !== 'same_password') {
        return failed(error);
      }
      acceptedCode = null;
      const { data } = await supabase.auth.getSession();
      cell.set(toUser(data.session));
      return OK;
    } catch (error) {
      return failed(error);
    } finally {
      resetting = false;
    }
  },

  async logOut() {
    // Only this phone: logging out here leaves the person signed in anywhere else.
    cell.set(null);
    await requireSupabase().auth.signOut({ scope: 'local' });
  },

  async deleteAccount() {
    try {
      const supabase = requireSupabase();
      const { error } = await supabase.functions.invoke('delete-account', { method: 'POST' });
      if (error) {
        return failed(error);
      }
      // The account is gone, so this phone is signed out whatever happens next.
      cell.set(null);
      await supabase.auth.signOut({ scope: 'local' }).catch(() => {});
      return OK;
    } catch (error) {
      return failed(error);
    }
  },
};

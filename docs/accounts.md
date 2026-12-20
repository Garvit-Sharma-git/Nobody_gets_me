# Accounts

Everyone signs up or logs in before onboarding. Accounts run on Supabase Auth, the same backend
the AI goes through. Until `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
are set, a demo runs instead: nothing leaves the phone and any details work. The bottom of Settings
says "demo sign-in" beside the version number while it does.

## The flow

1. **First screen** (`src/app/auth/index.tsx`): Create an account, or I already have an account.
2. **Age** (`auth/age`): birth month and year, asked neutrally. Under 18 goes to the under-18
   screen before any email is given. Only the outcome is kept, as `adult_confirmed_at` on the
   account; the date never is.
3. **Sign up** (`auth/sign-up`): Continue with Google, or an email and a password of at least 8
   characters. The privacy notice is linked.
4. **Confirm the email** (`auth/verify`): the 6-digit code from the email.
5. **Log in** (`auth/log-in`): Google, or email and password, with **Forgot your password?**
   (`auth/reset`): the email, then a code and a new password.
6. Then onboarding. The promise step doesn't ask for age again once the account has it. Someone
   new who picks Google from the log-in screen skipped the age step, so the promise step asks
   them to confirm they're 18, as before.

Settings → Account shows the email, **Log out** and **Delete my account**. Saved chats and calls
live only on the phone and aren't tied to the account, so both clear this phone; that way the
next person to log in on it never sees them. Deleting calls the `delete-account` Edge Function,
which deletes only the signed-in person's own account.

## Code

- `src/domain/account/account.ts`: email and password rules, the age check, the error kinds.
- `src/application/ports/auth.ts`: what the app needs from accounts.
- `src/infrastructure/auth/supabase-auth.ts` (real) and `demo-auth.ts` (demo).
- `src/composition/auth.ts`: picks one, and joins logging out and deleting to clearing the phone.
- The session is kept through `src/infrastructure/storage/encrypted-storage.ts` on phones.

## Setting up Supabase

In the Supabase dashboard:

1. **Authentication → Sign In / Providers → Email**: keep **Confirm email** on, and set the
   minimum password length to 8.
2. **Authentication → Emails → Templates**: the app asks for a code, not a link. In **Confirm
   signup** and **Reset password**, include the code, for example
   `Your code is {{ .Token }}`. Set up your own SMTP before launch; the built-in sender is
   heavily rate limited.
3. **Authentication → URL Configuration → Redirect URLs**: add `nobodygetsme://auth/callback`,
   `exp://**` for Expo Go in development, and your web app's `/auth/callback` (for local web,
   `http://localhost:8081/auth/callback`).
4. **Google**: in Google Cloud Console, create an OAuth client of type **Web application**, with
   the authorized redirect URI `https://<project-ref>.supabase.co/auth/v1/callback`. Paste its
   client ID and secret into **Authentication → Sign In / Providers → Google**.
5. **Edge Functions**: deploy the account deletion, `supabase functions deploy delete-account`.

`supabase/config.toml` mirrors this for local development; the Google client ID and secret come
from `SUPABASE_AUTH_EXTERNAL_GOOGLE_CLIENT_ID` and `SUPABASE_AUTH_EXTERNAL_GOOGLE_SECRET`.

## Before the App Store

Apple's guideline 4.8 asks apps that offer Google sign-in to also offer Sign in with Apple, or
another sign-in with the same privacy promises. Add it before an iOS release. Apple also requires
that an account can be deleted in the app, which Settings does.

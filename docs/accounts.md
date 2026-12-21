# Accounts

Everyone signs up or logs in before onboarding. Accounts run on Firebase Auth. Until the
`EXPO_PUBLIC_FIREBASE_*` values are set, a demo runs instead: nothing leaves the phone and any
details work. The bottom of Settings says "demo sign-in" beside the version number while it does.

## The flow

1. **First screen** (`src/app/auth/index.tsx`): Create an account, or I already have an account.
2. **Age** (`auth/age`): birth month and year, asked neutrally. Under 18 goes to the under-18
   screen before any email is given. Only the outcome is kept, as `adultConfirmedAt` in the
   account's Firestore record (`users/{uid}`); the date never is.
3. **Sign up** (`auth/sign-up`): Continue with Google, or an email and a password of at least 8
   characters. The privacy notice is linked.
4. **Confirm the email** (`auth/verify`): Firebase emails a link. The person taps it, comes back,
   and the app checks again by itself (or with "I've confirmed it"). Until then they aren't
   signed in.
5. **Log in** (`auth/log-in`): Google, or email and password. An unconfirmed email goes back to
   step 4 with a fresh link. **Forgot your password?** (`auth/reset`) emails a link to set a new
   one on Firebase's page; then the person logs in with it.
6. Then onboarding, from the beginning for a new account. The promise step doesn't ask for age
   again once the account has it. Someone new who picks Google from the log-in screen skipped the
   age step, so the promise step asks them to confirm they're 18.

Settings → Account shows the email, **Log out** and **Delete my account**. Saved chats and calls
live only on the phone and aren't tied to the account, so both clear this phone; that way the
next person to log in on it never sees them. Deleting happens in the app: it asks the AI Worker
to forget the account's free-session counts, deletes the Firestore record, then deletes the
Firebase account. Firebase allows that only soon after a log-in, so the app checks first; if the
log-in is old, it asks the person to log out and back in, and nothing is deleted.

## Code

- `src/domain/account/account.ts`: email and password rules, the age check, the error kinds.
- `src/application/ports/auth.ts`: what the app needs from accounts.
- `src/infrastructure/auth/firebase-auth.ts` (real) and `demo-auth.ts` (demo).
- `src/infrastructure/auth/google-credential.ts`: Google's native sheet on phones; the `.web.ts`
  version uses Google's pop-up in a browser.
- `src/infrastructure/backend/firebase.ts`: the Firebase app, Auth and Firestore.
  On phones the session is kept through `src/infrastructure/storage/encrypted-storage.ts`.
- `src/composition/auth.ts`: picks one, and joins logging out and deleting to clearing the phone.
- `firestore.rules`: each account may read its own record, write it once, and delete it; nothing
  else can be read or written.

## Setting up Firebase

1. Create a project in the [Firebase console](https://console.firebase.google.com) and add a
   **Web app**. Copy its config into `.env.local` as the `EXPO_PUBLIC_FIREBASE_*` values.
2. **Authentication → Sign-in method**: turn on **Email/Password** and **Google**. Under
   **Settings**, keep **Email enumeration protection** on and set the password policy to at least
   8 characters.
3. **Authentication → Settings → Authorized domains**: add `app.nobodygetsmee.com` and
   `nobodygetsmee.com`.
4. **Authentication → Templates**: set the sender name, and later a custom domain, so links come
   from `nobodygetsmee.com`.
5. **Firestore Database**: create it in production mode, in the same region as the functions.
6. **Google on phones**: add an **Android app** and an **iOS app** to the project
   (`com.nobodygetsme.app`, or whatever `app.json` says), add your signing SHA-1 for Android,
   and download `google-services.json` and `GoogleService-Info.plist` to the project root. Then
   in `app.json` set `android.googleServicesFile` and `ios.googleServicesFile` to them, and put
   the **Web client ID** from Google Cloud Console → Credentials in
   `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID`. Google sign-in on phones needs a development build; in
   Expo Go it says so and email still works.
7. Deploy the AI Worker (see `worker/README.md`).

## Before the App Store

Apple's guideline 4.8 asks apps that offer Google sign-in to also offer Sign in with Apple, or
another sign-in with the same privacy promises. Add it before an iOS release; Firebase Auth
supports it. Apple also requires that an account can be deleted in the app, which Settings does.

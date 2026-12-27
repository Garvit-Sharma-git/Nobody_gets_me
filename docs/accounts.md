# Accounts

Everyone signs up or logs in before onboarding. Accounts run on Firebase Auth. Until the
`EXPO_PUBLIC_FIREBASE_*` values are set, a demo runs instead: nothing leaves the phone and any
details work. The bottom of Settings says "demo sign-in" beside the version number while it does.

## The flow

1. **First screen** (`src/app/auth/index.tsx`): Let's untangle it, or Already have an account?
   Log in.
2. **Age** (`auth/age`): birth month and year, asked neutrally. Under 18 goes to the under-18
   screen before any email is given. Only the outcome is kept, as `adultConfirmedAt` in the
   account's Firestore record (`users/{uid}`); the date never is.
3. **A quick exercise** (`auth/try`): made-up words, nothing kept (see `docs/onboarding.md`).
4. **Sign up** (`auth/sign-up`): Continue with Google, or Continue with email, which opens an email
   and a password of at least 8 characters. The privacy notice is linked.
5. **Confirm the email** (`auth/verify`): Firebase emails a link. The person taps it, comes back,
   and the app checks again by itself (or with "I've confirmed it"). Until then they aren't
   signed in.
6. **Log in** (`auth/log-in`): Google, or email and password. An unconfirmed email goes back to
   step 5 with a fresh link. **Forgot your password?** (`auth/reset`) emails a link to set a new
   one on Firebase's page; then the person logs in with it.
7. Then onboarding, from the beginning for a new account, and not at all for an account that
   finished it, on any phone. Age isn't asked again once the account has it. Anyone signed in
   whose account doesn't say they're 18 or older, such as someone new who picks Google from the
   log-in screen, gets the same month-and-year step at the start of onboarding.

## Under 18 after signing in

The month and year stay only in the age step's memory on the phone, and are never written.

- **18 or older:** only the outcome goes to the account (`adultConfirmedAt`), which makes its record
  then. A Google account from the log-in screen has no record until this moment.
- **Under 18, with a Google account that sign-in just made** (`AuthUser.newAccount`: Firestore says
  there's no record, and Firebase made the account in the last 30 minutes): the phone is blocked at
  once, then `discardNewAccount()` deletes the Firebase account with the current sign-in. If
  Firebase wants a fresh sign-in, it asks Google once more and tries once again. Either way it
  signs out. If it still couldn't delete it, it says so (`not-deleted`), never that it did, and
  logs only the kind of problem (`new account not deleted`), never anything about the person or
  their age. No record, consent or preferences are ever saved for it.
- **Under 18, with an established account:** blocked on the phone, never deleted by itself, and
  nothing new saved. The under-18 screen offers **Delete my account** (the same as Settings) and
  **Log out**.

Being under 18 is only ever kept on the phone, and comes before everything else, so no address,
refresh, going back, other sign-in or logging out gets past it.

## The account's record

`users/{uid}` in Firestore holds choices and dates only, never anything the person writes:

| Field | What it is |
| --- | --- |
| `adultConfirmedAt` | When they confirmed being 18 or older. Written once; the rules refuse any change. |
| `privacyConsent` | `{ version, acceptedAt }` for the privacy notice they agreed to, or null once withdrawn. |
| `safetyAcknowledgedAt` | When they saw that this isn't emergency help. |
| `onboardingCompletedAt` | When they finished onboarding. |
| `interests` | Up to three of the six situation ids. |
| `supportMode` | `listen`, `understand`, `decide`, `wording`, or null. |

The record is the source of truth for these. It's read once, with the account, as they sign in
(`setupOf` in `src/infrastructure/auth/account-setup.ts`, which ignores anything out of shape), and
replaces the phone's copy (`withAccountSetup` in `src/domain/onboarding/steps.ts`): when they
disagree, the account wins. The one exception is a phone that finished onboarding before accounts
remembered it, whose account has nothing yet: the phone tells the account, once.

Every change is written to the account first, and the phone takes it in only once Firestore
confirms it (`src/application/onboarding/onboarding.ts`): consent, interests, support mode,
finishing onboarding, Settings → Your starting point, withdrawing consent and Delete everything.
A write that fails, or isn't confirmed within 12 seconds, changes nothing, and the screen says so
with a way to try again. Writes go one at a time, in order, and each states the whole value, so
trying again is harmless and two quick changes can't overwrite each other.

Logging out clears this phone but leaves the record, so logging back in skips onboarding.
"Delete everything" and "Delete my data" clear the record's setup fields first (the age outcome
stays), then this phone; if the account can't be reached, nothing is deleted, and it says so.
Deleting the account deletes the record.

The plan isn't in this record, and nothing in it can unlock anything: the AI Worker keeps the
session counts and plans (see `docs/plans.md`).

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
- `src/composition/account.ts` picks real or demo accounts and records; `src/composition/auth.ts`
  joins logging out and deleting to clearing the phone, and takes in what the account remembers
  whenever someone signs in.
- `src/application/ports/account-record.ts`: writing the account's record;
  `src/infrastructure/auth/firebase-account-record.ts` (real) and `demo-auth.ts` (demo).
- `firestore.rules`: each account may read and change only its own record, with only the fields
  above, each checked for type and size, and `adultConfirmedAt` never changed once set; nothing
  else can be read or written. Times must be ISO timestamps, the notice version must look like
  `2026-12-24.1-draft`, and an age outcome being added must be from this year or last, so it can
  never hold a birth date.
- `firestore-tests/rules.spec.js`: every rule, against the Firebase Emulator Suite. Run
  `npm run test:rules` after any change to the rules; it needs Java 25 or later on the computer
  (`JAVA_HOME`), and nothing reaches a real project. Deploy rules only on purpose, never as part of
  a change: `firebase deploy --only firestore:rules`, with `-P production` for the live project.

## Setting up Firebase

Development and production are separate projects, each set up this way (`docs/environments.md`).
The web addresses and file names here are production's.

1. Create a project in the [Firebase console](https://console.firebase.google.com) and add a
   **Web app**. Copy its config into `.env.production.local` (development's into `.env.local`) as the `EXPO_PUBLIC_FIREBASE_*` values.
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

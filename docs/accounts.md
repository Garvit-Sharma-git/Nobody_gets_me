# Accounts

Everyone signs up or logs in before onboarding. Accounts run on Firebase Auth. Until the
`EXPO_PUBLIC_FIREBASE_*` values are set, a demo runs instead: nothing leaves the phone and any
details work. The bottom of Settings says "demo sign-in" beside the version number while it does.

## The flow

1. **First screen** (`src/app/auth/index.tsx`): Let's untangle it, or Already have an account?
   Log in.
2. **Age** (`auth/age`): birth month and year, asked neutrally, and the day only when
   they'd turn 18 this very month, so someone still 17 is never let in. Under 18 goes to the
   under-18 screen before any email is given. Only the outcome is kept, as `adultConfirmedAt` in the
   account's Firestore record (`users/{uid}`); the date never is.
3. **A quick exercise** (`auth/try`): made-up words, nothing kept (see `docs/onboarding.md`).
4. **Sign up** (`auth/sign-up`): Continue with Google, or Continue with email, which opens an email
   and a password of at least 8 characters. The privacy notice is linked.
5. **Confirm the email** (`auth/verify`): Firebase emails a link. The person taps it, comes back,
   and the app checks again by itself (or with "I've confirmed it"). Until then they aren't
   signed in. The database refuses an unconfirmed account
   everything, so the age outcome is written only now. Firestore goes by what the ID token says,
   so a token from before the email was confirmed is replaced first (`catchUpToken`).
6. **Log in** (`auth/log-in`): Google, or email and password. An unconfirmed email goes back to
   step 5 with a fresh link. **Forgot your password?** (`auth/reset`) emails a link to set a new
   one on Firebase's page; then the person logs in with it.
7. Then onboarding, from the beginning for a new account, and not at all for an account that
   finished it, on any phone. Age isn't asked again once the account has it. Anyone signed in
   whose account doesn't say they're 18 or older, such as someone new who picks Google from the
   log-in screen, gets the same month-and-year step at the start of onboarding.

## Under 18 after signing in

The date stays only in the age step's memory on the phone, and are never written.

- **18 or older:** only the outcome goes to the account (`adultConfirmedAt`), which makes its record
  then. A Google account from the log-in screen has no record until this moment.
- **Under 18, with a Google account that sign-in just made** (`AuthUser.newAccount`: Firestore says
  there's no record, and Firebase made the account in the last 30 minutes): the phone is blocked at
  once, then `discardNewAccount()` deletes the Firebase account with the current sign-in. If
  Firebase wants a fresh sign-in, it asks Google once more and tries once again. Either way it
  signs out. If it still couldn't delete it, it says so (`not-deleted`), never that it did, and
  logs only the kind of problem (`new account not deleted`), never anything about the person or
  their age. No record is made for it unless it couldn't be deleted; then the record holds only
  `ageBlockedAt`, so signing in to it again finds the app closed.
- **Under 18, with an established account:** blocked on the phone at once, then on the account
  (`ageBlockedAt`), and never deleted by itself. If the account couldn't be told, the app tells it
  the next time it opens. The under-18 screen offers **Delete my account** (the same as Settings) and
  **Log out**.

Being under 18 comes before everything else, so no address, refresh, going back, other sign-in or
logging out gets past it on the phone.

## The age check on the server

The phone's own check can be got around by clearing a browser's storage or editing the page, so the
AI Worker makes its own (`worker/src/age.ts`). Before the AI or the voice does anything, it reads
the account's record from Firestore with the caller's own ID token, and answers only if
`adultConfirmedAt` is there and `ageBlockedAt` isn't. A yes is remembered in memory for five
minutes; a no never is. If the record can't be read, nobody gets through. Crisis words are
answered with help first, whatever the age, and deleting an account works at any age. The
Firestore rules let either outcome be written once and never changed.

What this can't do: the age is what the person says it is. Someone turned away before they have an
account leaves nothing on a server to remember them by, so with cleared storage they can start
again and give another date. Only checking identity documents or a similar service would stop that.

## The account's record

`users/{uid}` in Firestore holds choices and dates only, never anything the person writes:

| Field | What it is |
| --- | --- |
| `adultConfirmedAt` | When they confirmed being 18 or older. Written once; the rules refuse any change. |
| `ageBlockedAt` | When the age step said under 18, for an account that already existed. Never beside `adultConfirmedAt`; after it, nothing in the record can change. |
| `privacyConsent` | `{ version, acceptedAt }` for the privacy notice they agreed to, or null once withdrawn. |
| `safetyAcknowledgedAt` | When they saw that this isn't emergency help. |
| `onboardingCompletedAt` | When they finished onboarding. |
| `interests` | Up to three of the six situation ids. |
| `supportMode` | `listen`, `understand`, `decide`, `wording`, or null. |
| `preferences` | The settings that follow the account: `revisitReminders`, `callVoice`, `sounds`, `pauseAnimal`, or null. |
| `plusRequestedAt` | When they asked for Plus from the website's pricing page (Request), or null. |

**Asking for Plus.** While Plus can't be bought, the website's Request opens the app at
`/request-plus` (`src/app/request-plus.tsx`), which shows nothing: it notes the request and goes on
to sign-up, or Home for someone already signed in. Signed in, the account gets `plusRequestedAt`
straight away; signed out, the time waits on the phone (`usePlusRequestStore`, AsyncStorage) and
goes to the account as soon as they sign up or log in (`src/application/plans/plus-request.ts`,
called from `@/composition/auth`). A failed write keeps it waiting. Logging out clears a waiting
one, and Delete everything clears it from the record. The list of who asked is the accounts with
`plusRequestedAt` set, read in the Firebase console. Nothing about Plus appears in the app.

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

Settings are different: a change shows on the phone at once and goes to the account straight
after (`src/application/preferences/preference-sync.ts`); if that fails, the next change tries
again. Signing in takes the account's. The evening call and the app lock stay with each phone.

Logging out clears this phone but leaves the record, so logging back in skips onboarding.
"Delete everything" and "Delete my data" clear the record's setup fields first (the age outcome
stays), then this phone; if the account can't be reached, nothing is deleted, and it says so.
Deleting the account deletes the record.

The plan isn't in this record, and nothing in it can unlock anything: the AI Worker keeps the
session counts and plans (see `docs/plans.md`).

Settings → Account shows the email, **Your history on every device**, **Log out** and **Delete my
account**. Both clear this phone, so the next person to log in on it never sees what was there. Firebase deletes an account only soon after a
log-in, so the app checks first; if the log-in is old, it asks the person to log out and back in,
and nothing is deleted. Then, each step only once the one before has confirmed:

1. The history on every device, if it's on, is deleted from the account (`users/{uid}/vault/key`
   and `users/{uid}/history/*`).
2. The AI Worker deletes the account's rows in D1 (`POST /forget`), the free trial's included.
3. Firestore deletes `users/{uid}`.
4. Firebase deletes the sign-in, last, because the others need it.
5. This phone removes everything saved, and checks each entry is gone
   (`src/infrastructure/storage/erase.ts`).

A step that fails in a way that can pass is tried three times, and one that doesn't answer in 12
seconds counts as failed. If step 1 fails, nothing was deleted, and it says so. If a later step
fails, it says the account isn't fully deleted yet; the phone keeps everything, and Delete my
account again finishes it, since every step is harmless to repeat. "Your account is deleted" shows
only after all five. If only step 5 fails, it says that instead, and the app finishes clearing the
next time it opens. Logging out clears the phone the same way. Another phone signed in to the same
account can't be cleared from here.

## Your history on every device

Saved chats (each card with its conversation) and calls stay on the phone unless the person turns
this on, in Settings → Account or from History. Then they follow the account, end to end
encrypted (`src/application/sync/history-sync.ts`, `src/domain/sync/`, `src/infrastructure/sync/`):

- **Turning it on** makes a random AES-256 history key on the phone and a recovery key: 120
  random bits, shown once as `XXXX-XXXX-XXXX-XXXX-XXXX-XXXX` (Crockford base 32), with Copy. The
  account keeps the history key only sealed (AES-256-GCM) with a key worked out from the recovery
  key, in `users/{uid}/vault/key`. Nothing is saved until the person taps **I've saved it**; if
  another device turned it on first, this one asks for that key instead.
- **Each entry** is sealed with the history key, bound to the account and its name, and stored
  as `users/{uid}/history/{name}`, where the name is a keyed hash that says nothing about it. The
  server sees only names, sealed data, sizes and times. A deleted entry stays as its name with no
  data, so other devices learn it's gone. A call is sent only once it ends, and a reminder goes
  without its phone's notification, which stays with that phone.
- **On a new device**, signing in asks once for the recovery key ("Bring your history here").
  "Not now" leaves it in Settings and History. A wrong key changes nothing. **I can't find my
  key** starts over: the old history, which nothing can open any more, is deleted, a new key is
  made, and what's on this device goes up. Other devices notice the new key and ask for it,
  keeping their own copy meanwhile.
- **Syncing**: a change on the phone is sent two seconds later; changes from other devices are
  looked for when the app opens and when it comes back (at most every 30 seconds). A change made
  here since the last sync wins over the account's; a deletion here stays deleted. The phone keeps
  a ledger of what it sent, encrypted with the same device key as the cards, so an empty phone
  after a reinstall is never mistaken for one where everything was deleted, and nothing is
  compared until the saved cards and calls have been read.
- **Logging out** stops syncing before the phone is cleared, then forgets the key here. **Turn it
  off**, **Delete everything** and **Delete my account** remove the key, then every entry, from
  the account; Turn it off keeps everything on this device.
- The key is kept in the platform keystore (`expo-secure-store`), with the recovery key so
  Settings can show it again; the web app keeps it in the browser's storage, like its other data.
- Without Firebase, the demo keeps the account's side in this phone's storage, so the flow can
  be tried.

Firestore's free plan allows 50,000 reads and 20,000 writes a day: each look costs two reads plus
one per changed entry, and each sync one write per changed entry.

## Code

- `src/domain/account/account.ts`: email and password rules, the age check, the error kinds.
- `src/application/ports/auth.ts`: what the app needs from accounts.
- `src/infrastructure/auth/firebase-auth.ts` (real) and `demo-auth.ts` (demo).
- `src/infrastructure/auth/google-credential.ts`: Google's native sheet on phones; the `.web.ts`
  version uses Google's pop-up in a browser.
- `src/infrastructure/backend/firebase.ts`: the Firebase app, Auth and Firestore.
  On phones the session is kept through `src/infrastructure/storage/encrypted-storage.ts`. In a
  browser it goes through the same encrypted storage as saved cards (`sealed-session.ts`); tabs tell
  each other when it changes.
- `src/composition/account.ts` picks real or demo accounts and records; `src/composition/auth.ts`
  joins logging out and deleting to clearing the phone, and takes in what the account remembers
  whenever someone signs in.
- `src/application/ports/account-record.ts`: writing the account's record;
  `src/infrastructure/auth/firebase-account-record.ts` (real) and `demo-auth.ts` (demo).
- `firestore.rules`: each account may read and change only its own record, key and history, once its email is
  confirmed or Google vouched for it (the AI Worker's own test), with only the fields
  above, each checked for type and size, and `adultConfirmedAt` never changed once set; nothing
  else can be read or written. Times must be ISO timestamps, the notice version must look like
  `2026-12-29.1`, and an age outcome being added must be from this year or last, so it can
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

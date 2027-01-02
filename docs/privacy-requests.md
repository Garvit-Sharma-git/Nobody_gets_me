# Privacy: what's kept, for how long, and answering requests

For the owner. What people are told is in `src/domain/privacy/notice.ts` and the website's
`/privacy`; if anything here changes, change those too and bump `PRIVACY_NOTICE_VERSION`.

## What's kept, and when it goes

| What | Where | When it goes |
| --- | --- | --- |
| Saved chats and cards, calls, feedback | The person's phone or browser only | When they delete it, log out, or delete the account. Never by itself. |
| Settings, sessions used | The same | The same |
| Email, sign-in details | Firebase Auth | With the account. Google can take [up to 180 days](https://firebase.google.com/support/privacy) to clear its backups. |
| Age outcome, consent, how the app was set up | Firestore `users/{uid}` | With the account |
| Free sessions used this month | Cloudflare D1 `usage` | Within an hour of the month ending (UTC). A Plus account's row stays, since it's what says it's on Plus. |
| Which sessions were counted | D1 `counted_sessions` | After 30 days |
| Requests this minute and day | D1 `request_counts` | Within an hour of that minute or day ending |
| Accounts whose email was never confirmed | Firebase Auth | After 30 days, once it's switched on (below) |

D1 keeps its own history, which can't be turned off, for
[7 days on Cloudflare's free plan and 30 on the paid one](https://developers.cloudflare.com/d1/reference/time-travel/).
If the plan changes, the notice and `/privacy` have to say 30.

The Worker does the deleting itself, every hour (`worker/src/upkeep.ts`).

## The privacy address

Set `PRIVACY_CONTACT_EMAIL` in `src/domain/privacy/contact.ts` once there's an inbox someone reads.
The app's notice and the website's `/privacy` and `/contact` then show it, after the app is
released and `npm run website:build` is run and deployed. Until then, all three say there's no
address yet. A lawyer should confirm who the notice names as responsible for the data, its postal
address, and the safeguard for sending UK data abroad; the notice says none of these yet.

## Deleting accounts whose email was never confirmed

Off until these steps are done, because it deletes accounts for good and needs a Google key.

1. In Google Cloud's console for the Firebase project, make a custom role with only
   `firebaseauth.users.get`, `firebaseauth.users.delete` and `datastore.entities.delete`. It can't
   read a Firestore record, change an account, or do anything else.
2. Make a service account with only that role, and a JSON key for it.
3. In `worker/`, `npx wrangler secret put FIREBASE_UPKEEP_KEY --env production` and paste the whole JSON. Then delete
   the downloaded file. The development and live Workers each need their own project's key; a key
   for the wrong project is never used.
4. Run `npm run deploy:production`. `UNCONFIRMED_ACCOUNTS` is `count`, so it only logs `upkeep: accounts to delete` with a
   number. Compare it with the Authentication page in Firebase's console for a day or two.
5. Set `UNCONFIRMED_ACCOUNTS` to `delete` under `env.production` in `wrangler.jsonc` and run
   `npm run deploy:production`.
6. Add to the notice ("How long it's kept") and `/privacy`: "If you never confirm your email, your
   account is deleted after 30 days." It isn't there now because it isn't true yet.

An account goes only if its email isn't confirmed, a password is its only way in, and nobody made
it, logged in or kept it open for 30 days. Disabled accounts stay. Someone deleted this way can
sign up again with the same email.

## The admin page

For the owner only: `/admin` in the web app lists every account, with totals. Nothing in the app
links to it. It shows what Firebase's console and D1 already show, in one place, and nothing more:

- the account's email, whether it's confirmed, how they sign in, when it was made, when they last
  signed in and when the app was last open and signed in (Firebase Auth);
- the age outcome, whether onboarding is finished, and when they asked for Plus (Firestore
  `users/{uid}`; no other field is asked for);
- the plan and the free sessions used (D1 `usage`).

"Active" means the app was open and signed in within 7 days. Nobody's "logged in right now" is
kept anywhere, so it can't be shown. "Subscribers" stays empty until Plus can be bought. Chats,
cards and calls are never on a server in a readable form, so they can't be there. The page keeps
nothing: it asks again each time it opens, and the answer is never cached.

The AI Worker decides who sees it (`worker/src/admin.ts`, `signedInAdmin` in `worker/src/auth.ts`).
Everyone else, signed in or not, is told the page doesn't exist. To turn it on, in each
environment that should have it:

1. In Google Cloud's console for the Firebase project, make a custom role with only
   `firebaseauth.users.get`, `datastore.entities.get` and `datastore.entities.list`. It can't
   change or delete anything.
2. Make a service account with only that role, and a JSON key for it.
3. In `worker/`, `npx wrangler secret put FIREBASE_ADMIN_KEY --env production` and paste the whole
   JSON. Then delete the downloaded file.
4. `npx wrangler secret put ADMIN_EMAILS --env production` and type the admin's email, or several
   separated by commas. The account has to exist in the app, with its email confirmed.
5. Run `npm run deploy:production` in `worker/`, log in to the web app as that account and open
   `/admin`.

For development, leave out `--env production` and use the development project's key. To turn it
off, delete either secret (`npx wrangler secret delete ADMIN_EMAILS --env production`).

Treat the page as personal data: don't share a screen or a screenshot of it, and use it to answer
a request only for the person who wrote (below). If an admin's own account is deleted, it stops
being an admin until it's made again with the same email. A lawyer should confirm the privacy
notice covers the owner reading account details this way; it names what's kept, not who at the
company can read it.

## Answering a request

Most people can do it themselves: Settings → Download my data, or Delete my account. When someone
writes instead:

1. **Reply within one month**, which is the UK's limit. Note the date it arrived.
2. **Check it's them.** They should write from the account's email. Never ask for identity
   documents, and never confirm to anyone else that an account exists.
3. **A copy:** point them to Download my data. If they can't get in, send what Firebase Auth,
   Firestore `users/{uid}` and D1 hold for their uid. Their chats and calls are only on their
   device; we can't see or send them, and say so.
4. **Deletion:** point them to the steps at `/privacy#delete-your-account`. If they can't get in,
   delete their D1 rows (`usage`, `counted_sessions`, `request_counts`, and `listen_tickets` if it
   exists), then the Firestore record, then the account in Firebase. Tell them what's saved on their
   device stays until they log out there or remove the app.
5. **Keep only** the date, the kind of request and when it was answered.

If information leaks, the UK's ICO has to be told within 72 hours of finding out when people could
be harmed, and US states have rules of their own. Get legal advice the same day.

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

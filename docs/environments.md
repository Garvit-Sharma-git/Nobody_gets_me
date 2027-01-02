# Development and production

Two backends that share nothing. Whatever names no environment goes to development, so the live one
is only ever reached on purpose.

| | Development | Production |
| --- | --- | --- |
| Firebase project (Auth, Firestore, Hosting) | `nobody-gets-me-dev` | `nobody-gets-me` |
| AI Worker | `nobody-gets-me-ai-dev` | `nobody-gets-me-ai` |
| D1 database | `nobody-gets-me-dev` | `nobody-gets-me` |
| Claude and Cartesia keys | their own | their own |
| App id | `com.nobodygetsme.app.dev`, "Nobody Gets Me (Dev)" | `com.nobodygetsme.app` |
| App values | `.env.local`, or EAS `development` | `.env.production.local`, or EAS `production` |
| EAS profiles | `development`, `preview` | `production` |

Production's names, ids and data are the ones from before there were two, so nothing moved and
nobody's saved cards, account or session count changed.

## What keeps them apart

- `config/environments.js` checks every app build (`app.config.js` runs it for `expo start`, exports
  and EAS). The build stops if its Firebase project or AI Worker belongs to the other side.
  `APP_ENV` picks the side, and is `development` unless set.
- `firebase deploy` goes to `nobody-gets-me-dev` unless you add `-P production`. The web app is built
  for whichever project is being deployed to (`scripts/build-web-for-deploy.mjs`), from that side's
  own files.
- `worker/wrangler.jsonc` holds development at the top and production under `env.production`. Each
  Worker accepts only its own Firebase project's sign-ins, and only its own web pages.
- `__tests__/environments-test.ts` fails if the two start to share anything, or a setting is added to
  one and not the other.

## Setting up development, once

1. In the [Firebase console](https://console.firebase.google.com), create `nobody-gets-me-dev` and set
   it up as in `docs/accounts.md`. Project ids are global: if it's taken, pick another and change it
   in `config/environments.js`, `.firebaserc` and `worker/wrangler.jsonc`.
2. For phone builds, add an Android and an iOS app with the id `com.nobodygetsme.app.dev`, and save
   their files in the project root as `google-services.dev.json` and `GoogleService-Info.dev.plist`.
3. Create a separate Claude key and Cartesia key for development, each with a low spending limit.
4. The development Worker:

   ```bash
   cd worker
   npx wrangler d1 create nobody-gets-me-dev      # add the database_id to the top d1_databases entry
   npx wrangler d1 migrations apply nobody-gets-me-dev --remote
   npx wrangler secret put ANTHROPIC_API_KEY      # the development key
   npm run deploy
   ```

   To run it on your computer instead, put the development keys in `worker/.dev.vars`, then
   `npx wrangler d1 migrations apply nobody-gets-me-dev --local` and `npm run dev`.
5. Copy `.env.example` to `.env.local` and fill it in with the development values.
6. `firebase deploy --only firestore:rules` puts the rules on the development project.
7. For the web app there, add a Hosting site `nobody-gets-me-dev-app`, and add its address to the
   development `ALLOWED_ORIGINS`.

## Releasing to people

A push to `main` does all of this, after the tests (`docs/deploying.md`). By hand:

```bash
firebase deploy -P production --only firestore:rules
firebase deploy -P production --only hosting           # needs .env.production.local
npx eas-cli@latest build --profile production
cd worker && npx wrangler d1 migrations apply nobody-gets-me --remote --env production
npm run deploy:production                              # in worker/
```

Keep this order the first time the Worker's age check (`worker/src/age.ts`) goes live: it turns away
an account whose record doesn't say it's 18 or older, and the new app is what puts that there for
existing accounts. Deploy the Worker once people have had time to update and open the app.

`.env.production.local` has the same names as `.env.example`, with the live values. Keep the live
Claude and Cartesia keys only in the live Worker (`npx wrangler secret put <name> --env production`),
never in a file.

The admin page's two secrets, `ADMIN_EMAILS` and `FIREBASE_ADMIN_KEY`, are set the same way, each
environment with its own project's key (`docs/privacy-requests.md`). Without them the page is off.

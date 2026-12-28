# Deploying

Every push to `main` is tested and, only if every test passes, released to people
(`.github/workflows/deploy.yml`, the owner's decision). So only push to `main` what's ready to go
live. The workflow can also be run by hand: Actions → Test and deploy → Run workflow.

## What runs

1. **Tests**: typecheck, lint and unit tests (`npm run check`), the AI Worker's typecheck, the
   Firestore rules in the emulator, the web app in Chrome (`npm run test:e2e`) and the website in
   Chrome (`npm run website:test`). Anything failing stops the release.
2. **Release**, in the order `docs/environments.md` gives:
   1. Firestore rules (`firebase deploy -P production --only firestore:rules`).
   2. The website and the web app (`firebase deploy -P production --only hosting`, which builds the
      web app for production first).
   3. The AI Worker's database migrations (`wrangler d1 migrations apply … --env production`).
      Applied ones are skipped.
   4. The AI Worker (`npm run deploy:production` in `worker/`).

One release runs at a time; a push made during one waits for it to finish. The Worker's secrets
(the Claude and Cartesia keys) stay in Cloudflare and are never read by the workflow.

## Setting it up, once

In GitHub: **Settings → Secrets and variables → Actions**.

**Secrets** (hidden):

| Name | What it is |
| --- | --- |
| `FIREBASE_SERVICE_ACCOUNT` | The JSON key of a service account in the `nobody-gets-me` Google Cloud project with the roles **Firebase Hosting Admin**, **Firebase Rules Admin** and **Service Usage Consumer**. Google Cloud console → IAM & Admin → Service Accounts → Create, add the roles, then Keys → Add key → JSON, and paste the whole file. |
| `CLOUDFLARE_API_TOKEN` | A Cloudflare API token from the "Edit Cloudflare Workers" template, with **D1: Edit** added, for the Nobody-gets-me account. Cloudflare dashboard → My Profile → API Tokens. |

**Variables** (public: they're built into the web app anyway). Copy each from the live values in
`.env.production.local` (or `.env.local` if that's where the live ones are):

`EXPO_PUBLIC_FIREBASE_API_KEY`, `EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN`, `EXPO_PUBLIC_FIREBASE_PROJECT_ID`
(`nobody-gets-me`), `EXPO_PUBLIC_FIREBASE_APP_ID`, `EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID`,
`EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID`, `EXPO_PUBLIC_AI_URL` (the live Worker,
`https://nobody-gets-me-ai.nobody-gets-me-ai.workers.dev`) and `EXPO_PUBLIC_USE_REMOTE_AI` (`1`).
The build stops if one is missing or belongs to development.

Optional, and recommended: **Settings → Environments → New environment → `production`**, and add
yourself under "Required reviewers". Then every release waits for your approval after the tests
pass, and nobody else's push goes live without you. **Settings → Branches** can also require pull
requests into `main`.

## Phone apps

The workflow doesn't build the phone apps; those go through EAS (`docs/environments.md`).

# Nobody Gets Me

Clarity before you react. A private place for adults aged 18 to 27, in the US first and then the
UK, to make sense of a confusing friendship or dating situation before deciding what to do. It is
not therapy, not an AI companion and not a judge.

## Tech stack

- **App:** Expo SDK 58, React Native 0.88, TypeScript, Expo Router (routes in `src/app`)
- **Backend:** Supabase (Postgres, Auth, Edge Functions), with local config in `supabase/`
- **Data fetching:** TanStack Query
- **Session security:** the login session is encrypted at rest with AES-256-GCM (expo-crypto); the key lives in the device keystore (expo-secure-store)
- **Quality:** Jest with React Native Testing Library, ESLint, Prettier
- **Builds and releases:** Expo cloud builds, submit and over-the-air updates (`eas.json`)

## Getting started

```bash
npm install
cp .env.example .env.local   # fill in once the Supabase project exists
npm start                    # scan the QR code with the Expo Go app on your phone
```

The app runs without Supabase configured. First launch opens onboarding. Until the AI backend is
connected, a rules-based demo AI stands in, labelled "Demo AI" on screen. In development builds,
Settings has a Developer section to add sample cards, reset the free sessions and restart
onboarding, and the "Come back at 18" screen has its own restart button, so trying the under-18
path never locks you out.

Calls speak in Expo Go, but listening needs the phone's speech recognizer, which comes with a
development build (`npx eas-cli@latest build --profile development`). Until then, calls in Expo
Go ask you to type your replies. The chat's mic and its photo button work the same way: they use
the phone's own speech and text recognition, so in Expo Go they explain that and you type
instead.

- Onboarding's strategy and design principles: `docs/onboarding.md`.
- The core app's screens, privacy rules and AI contract: `docs/core-app.md`.

## Scripts

| Command           | What it does                                         |
| ----------------- | ---------------------------------------------------- |
| `npm start`       | Start the development server                         |
| `npm run android` | Start and open on a connected Android device         |
| `npm run check`   | Typecheck, lint and test; run before every commit    |
| `npm test`        | Run the unit and routing tests                       |
| `npm run format`  | Format all files with Prettier                       |
| `npm run doctor`  | Check dependency versions and config with Expo Doctor |

## Project structure

```
src/
  app/           Screens and layouts (Expo Router). Only route files live here.
  components/    Shared UI components: buttons, option cards, chips, text
  features/      Feature logic and components: onboarding, reflect (the Clarity Session and AI
                 engine), reflections (saved cards), revisit, feedback, plans, safety, privacy
  hooks/         Shared hooks
  lib/           Env config, Supabase client, encrypted storage, haptics, query client
  theme/         Colours, fonts, spacing, typography and motion
__tests__/       Tests, named *-test.ts or *-test.tsx
docs/            Product and design notes: onboarding and the core app
supabase/        Local Supabase config; migrations and edge functions go here
```

## Backend setup

1. Create a Supabase project in a US region. Check UK data-transfer rules before the UK launch.
2. Put the project URL and publishable key in `.env.local`.
3. Link the local folder: `supabase link --project-ref <project-ref>`.
4. Put secrets, such as AI provider keys, in Edge Function secrets with `supabase secrets set`.
   Never put them in `EXPO_PUBLIC_*` variables, which anyone with the app can read.
5. Build the `reflect` Edge Function to the contract in `docs/core-app.md`, then set
   `EXPO_PUBLIC_USE_REMOTE_AI=1` to switch from the demo AI to the real one.

## Builds and the Play Store

1. Link the project to an Expo account: `npx eas-cli@latest login`, then `npx eas-cli@latest init`.
2. Add the Supabase values as Expo environment variables. `.env.local` is not uploaded to cloud builds.
3. Tester build (installable APK): `npx eas-cli@latest build --profile preview --platform android`.
4. Store build (AAB): `npx eas-cli@latest build --profile production --platform android`.
5. Upload the first AAB by hand in Play Console. After that, `npx eas-cli@latest submit` sends
   builds to the closed testing track as drafts.

New personal Play developer accounts must run a closed test with at least 12 testers, opted in
for 14 continuous days, before they can publish to production.

Expo Go only includes Expo's bundled native modules. Once the app adds a library with its own
native code, such as RevenueCat, use a development build: `--profile development`.

## Before the first store upload

- `com.nobodygetsme.app` is the Android package name and iOS bundle ID. It cannot be changed after
  the first Play upload, so change it in `app.json` now if you want a different one.
- The app icon and splash screen are in `app.json`, with the art in `assets/`. iPhones use the
  layered `assets/app.icon`, which opens in Apple's Icon Composer.
- `LICENSE` is the MIT license that came with Expo's starter template. Replace or delete it if the
  app stays closed-source.

## Product and safety rules

See the rules at the top of `AGENTS.md`. They apply to every change, human or AI.

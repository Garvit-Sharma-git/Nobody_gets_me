## Project rules: Nobody Gets Me

Nobody Gets Me is a personal clarity app for adults aged 18 to 30, in the US first and then the UK, who want a clearer head about whatever is on their mind: a confusing message or relationship, a decision they're stuck on, work or school, family, or thoughts that keep going round (the owner's decision; it began with relationships alone). It is never framed as only for relationships, and never as therapy. Tagline: "Clarity before you react." Build to the product ideology PRD (`docs/product-ideology-prd.md`, kept on the owner's machine and out of git); `docs/core-app.md` maps it to the code. Not a therapist, not a friend or companion, not a judge, not a dating or pickup coach, not a generic chatbot, not an engagement machine. These rules apply to every change:

- Never label the user or anyone they describe: no "toxic", "narcissist", "avoidant", attachment styles or diagnoses, in UI copy, prompts or AI output. Name thoughts, never people.
- The person makes every choice. Feelings, needs, facts and assumptions are suggestions they can change; the app never picks the next step for them.
- A session starts with free text and never requires a category. The guide then talks it through with the person, asking at most one question per turn, and never presses for an answer.
- Perspectives never force a positive reading, never dismiss the concern, and never invent context. When someone describes abuse or control, name the concern plainly, point to help, and leave perspectives out.
- Tone is warm, calm and tentative ("One possibility is…", "Based on what you've shared…"). Never "overreacting", no alarming labels, no red or green judgment colours. US English copy.
- Crisis resources must always be reachable and never sit behind a paywall: in Settings ("Need help now?"), on the under-18 screen, and automatically whenever crisis or abuse words come up. The onboarding consent screen doesn't list them (the owner's decision). Onboarding is the hook, age, a made-up exercise and sign-up, then six steps: consent, interests, support mode, an example Clarity Card, the evening call (optional), and the start (`docs/onboarding.md`). Helplines come from `src/domain/safety/helplines.ts` and follow the phone's region; re-verify every number before release.
- Check what the person writes with `detectSafetyConcern` on the device before any AI call. A crisis opens the support screen and no analysis; abuse goes through `withSafety`.
- Never build streaks, scores, feeds, personas or companion behaviour. The AI has no name, avatar or backstory, and every session ends at a Clarity Card readable in under a minute. Progress is plain counts only. The one-minute pause's animals are decoration: the person picks one by how it looks, and they're never named, never speaking, never earned or unlocked, never a companion.
- The only notifications are the ones the person asks for: revisit reminders, and the evening call (`src/domain/reminders/evening.ts`), which is off unless they turn it on in onboarding or Settings, rings once a day at a time they pick between 6 and 9:30 pm, and opens an incoming-call screen whose "Not tonight" asks nothing more (the owner's decision). Never between 10 pm and 8 am, nothing personal on the lock screen, never "We miss you", never a count of days missed or anything that plays on insecurity.
- Free is 3 Clarity Sessions a month, and the AI Worker enforces it, never the phone. Plus purchases are off: `ENABLE_PLUS_PURCHASES = false` in `src/config/features.ts` is the one switch. While it's off, no plans, paywall, Unlock Plus or upgrade appears anywhere, a link to a plans screen goes Home, and nothing reaches the billing provider (`application/plans/plus-purchase.ts`). The Plus screens, plans sheet, `Billing` port and their tests are kept, not deleted. Turning it on needs a connected store and the owner's explicit approval (`docs/plans.md`). When the free sessions are used up, the chat says so with only "View saved Clarity Cards" and "Return to Home", and the server's reset date if it gave one, never one worked out on the phone. Saved cards and help are never locked. Once Plus launches: .99 a month or 9.99 a year, offered after a first real Clarity Card, never in onboarding, mid-session or on safety help, and offering only what's built.
- Never send what someone writes, their feelings or their cards to analytics, crash reports or logs.
- All AI calls go through the AI Worker on Cloudflare Workers (`worker/`), never directly from the app; it checks each caller's Firebase ID token. This keeps Firebase on its free plan (the owner's decision). Secrets such as AI provider keys live only in the Worker's secrets; `EXPO_PUBLIC_*` values, including Firebase's web config, are public. The Worker repeats the phone's safety and masking checks; `worker/src/shared/` copies them exactly, and `__tests__/worker-contract-test.ts` fails if they drift. Hide names, street addresses, emails, phone and account numbers, links and social handles (`createMasker`) before anything is sent, over the whole request at once and in the guide's lines too: a person is "[Person 1]" to the AI, and the phone puts the name back in the answer. Never send the AI who the person is.
- The privacy notice names the AI provider. Bump `PRIVACY_NOTICE_VERSION` whenever its meaning changes.
- Everyone signs up or logs in before onboarding (`docs/accounts.md`), through Firebase Auth: email and password (confirmed from an email link), or Google. Sign-up asks for a birth month and year before any email, and keeps only whether the person is 18 or older, never the date; anyone signed in whose account doesn't say so gets the same age step at the start of onboarding. Under 18, a Google account that sign-in just made is deleted (asking Google again once if Firebase wants a fresh sign-in) and signed out; an established account is never deleted by itself, and the under-18 screen offers the usual deletion. Being under 18 stays on the phone, through logging out too. Saved chats and calls stay on the phone and aren't tied to the account, so logging out and deleting the account both clear this phone. The account's own record (`users/{uid}`) keeps only the age outcome and how the app was set up (consent version and time, onboarding finished, interests, support mode) and is the source of truth for them: each write is confirmed before the phone takes it in, a failed one says so with Retry, and logging out or a new phone never means onboarding again. Screens reach accounts through `@/composition/auth`.
- Persist the auth session only through `src/infrastructure/storage/encrypted-storage.ts`.
- An unsaved chat lives only in memory while the app is open; "New chat" and Done clear it. A call has its own conversation store (`callSessionStore`), so it never disturbs a chat until the person opens the call there. Keep a chat only when the person saves its card, together with the conversation, through `secureJSONStorage`.
- The Clarity Session is a conversation, and a call is the same conversation spoken aloud. Both run `src/application/guide/guide.ts`, so change the flow there, once. The guide talks the situation through one thing at a time (feelings and needs, what they know and what they might be guessing, other ways to see it, what they might do), and the Clarity Card comes only when the person wants it: from "Make my card", by asking for it, or with a yes when the guide offers. The guide offers when things seem clear, and after `OFFER_AFTER` replies at the latest, but never ends the talk itself; every session still ends at the card, never at open-ended chatting. Coming back to the chat after two hours without a word (`FRESH_AFTER_MS`), the guide starts afresh with a greeting for the time of day, or, if an unsaved talk is still open, asks once whether to pick it up or start fresh. It never checks in on mood, never pulls anyone back, and never interrupts help on screen. Before the first call the person picks a female or male voice in a bottom sheet; later calls start straight away in it, Settings can change it, and a pause ends their turn. Voices are described by how they sound, never named or given a personality. Every call is saved to History with its transcript, encrypted on the phone (by the owner's decision); the audio itself is never kept. Crisis words on a call stop the questions and bring up the help lines.
- The support mode (just listen, help me understand, help me decide, help me find the right words: `listen`, `understand`, `decide`, `wording`) shapes every turn of a session. Each new session takes a copy of the preference (default `understand`), the guide sends it as `supportMode` with every session request, and the AI Worker puts its exact instruction in the system prompt, after the tone and safety rules, which always win. Changing it in Settings affects new sessions only; a session from before support modes takes a copy once. It also words the first question (`openerFor`). Interests pick the example card and the three starter prompts above an empty chat (`src/domain/clarity/starters.ts`): a tap only fills the box, typing or dismissing hides them for that chat, and nothing about them is saved.
- Everything the guide says lives in `src/application/guide/guide-lines.ts`, written to these tone rules. Screens talk only to `reflectionEngine`. The scripted demo engine runs only in tests or with `EXPO_PUBLIC_DEMO_AI=1`, never for people: without the AI, the app says it couldn't reach it. Keep the demo engine's output valid against `src/infrastructure/ai/schemas.ts`, because the real AI must meet the same contract (see `docs/core-app.md`).
- Photos are read on the phone (`src/infrastructure/device/photo-reader.ts`): the words go into the message box for the person to check, the picker's copy is deleted straight away, and the photo itself is never uploaded, sent to the AI or kept. Voice typing (`src/application/dictation/dictation.ts`) records nothing either, and neither sends a message by itself.
- Remote voice is off, by the owner's decision, until Cartesia's training opt-out, retention and DPA are confirmed: `ENABLE_REMOTE_VOICE = false` in `src/config/features.ts` and `CLOUD_VOICE = "off"` in `worker/wrangler.jsonc`. While it's off, nothing spoken leaves the device: calls and voice typing use only the phone's own on-device recognizer and voices, and where there's none (every browser, for listening) the person types. Turning it on needs the owner's explicit approval, both switches, and Cartesia named again in the privacy notice and on the website (`worker/README.md`).
- Once it's on, calls and voice typing use Cartesia for speech to text and the guide's voice, only through the AI Worker (`POST /speak`, `GET /listen`), with `CARTESIA_API_KEY` kept in its secrets. Sound streams straight through and is never recorded or kept; a spoken line's MP3 stays in the app's cache only while it plays. The web app uses Cartesia the same way (`*.web.ts`). `/listen` is opened only with a single-use ticket from `POST /listen/ticket`, never with the account's token, and never in an address. The guide then speaks only in the Cartesia voice (the owner's decision): if it can't be reached, the call pauses with a plain note and Try again, never a stand-in voice. Listening still falls back to the device's own recognizer, on the device only.
- Safety and thinking-habit patterns must accept curly apostrophes (’), which phone keyboards type by default.
- Keep to the layers in `docs/architecture.md`; lint enforces them. `src/domain` and `src/application` never import React, Expo, storage or a store; they reach those through a port in `src/application/ports`, wired in `src/composition`. Screens import `@/composition`, never `@/infrastructure`.
- Run `npm run check` (typecheck, lint, tests) before declaring a task done. After changing `firestore.rules`, run `npm run test:rules` (the Firestore emulator; needs Java 25 or later), and after changing onboarding or the chat, `npm run test:e2e` (Playwright in the installed Chrome). Never deploy rules or the Worker as part of a task.
- The website (`website/`) is generated from `website/src`; follow `docs/website.md`, and run `npm run website:test` after changing it.

## UI and design rules

People use this app while upset, so every screen should feel calm, modern, private and human. Keep the interface quiet: warm neutrals, few emojis, one primary action per screen, and progressive disclosure (show the suggestions first, keep more options behind "More"). See `docs/onboarding.md` for the reasoning.

- Light theme only. Use the tokens in `src/presentation/theme` and `ThemedText` variants; don't hard-code colours, font sizes or spacing, and check any new colour pairing for WCAG AA contrast.
- Show, don't tell: one short headline, at most one short line under it, and let a visual or interaction do the explaining. No paragraphs.
- Use springy `PopIn` only for moments of delight (the card landing, a finish); use `FadeIn` and critically damped motion everywhere else. Never animate full-screen backgrounds.
- Build touchables from `Button` or `PressableScale`, so every press gets instant feedback.
- Keep the primary action at the bottom; back or close top left on stacked screens. The tab screens have the call button top right and nothing top left; there's no help link in the top bar.
- The bottom bar holds Home, Chat, History and Settings. The Clarity Session is the Chat tab; its edit sheets (`session/edit-line`, `session/edit-card`) open above the tabs. History has two tabs, Chats and Calls.
- A call screen has exactly three controls, as on any phone call: Speaker, Mute and End. Only while something has gone wrong does a Try again button join them. A quiet person is never nudged; the call keeps listening. Typing appears only where the phone can't listen.
- On the Chat tab the bar shrinks to a small pill of icons (`COMPACT_ROUTES` in `src/presentation/components/tab-bar.tsx`); the labels stay for screen readers. The photo button sits outside the chat's message box on the left and the mic outside on the right, both small and tinted, with Send inside the box; keep its placeholders to one line on a 360-point-wide phone.
- The tab bar floats over the content and steps aside while the keyboard is up. Every tab screen uses `<AppScreen tab>`, which leaves room for the bar and its safe area, and keeps a footer such as the chat's composer just above it; without it, the bar covers the last item.
- Respect reduced motion (`useReducedMotion`), and stop decorative animations when their screen is out of view.
- Play haptics only through `src/presentation/lib/haptics`, and only for choices, confirmations, completions, replaying Home's thought for today, and the taps that follow the breath on the one-minute pause.
- Play sounds only through `src/presentation/lib/sounds`, and only for a thought finding its place, the card landing, and something being kept. Never on an everyday tap, a call, the lock, or anything to do with safety. The silent switch keeps them quiet, and Settings can turn them off.
- Give every control an accessibility role, label and state, and hide decorative art from screen readers.

This is an Expo/React Native mobile application. Prioritize mobile-first patterns, performance, and cross-platform compatibility.

## Expo has changed — do not trust your training data

Expo ships breaking changes every SDK release. APIs you remember are likely renamed, moved, or removed. Before writing any code that touches an Expo, EAS, or React Native API:

1. Read the major version of the `expo` package in `package.json`.
2. Fetch the matching versioned docs: `https://docs.expo.dev/versions/v<major>.0.0/`
3. For anything else, fetch https://docs.expo.dev/llms.txt — an index of all Expo docs with corrections to common LLM misconceptions. Follow its links to the specific page you need; never answer from memory.

## Commands

Use `bunx` instead of `npx` if the project uses bun (`bun.lock` present).

```bash
npx expo install <package>  # ALWAYS use instead of npm/yarn/pnpm/bun add — resolves SDK-compatible versions
npx expo start              # start the dev server
npx expo lint               # lint
npx tsc --noEmit            # typecheck
npx expo-doctor             # diagnose dependency and config issues
npx expo install --fix      # fix incompatible package versions
```

Run lint and typecheck before declaring any task done.

## Navigation & Routing

- Use **Expo Router** for all navigation. Routes live in `src/app/` — every file there is a screen, `_layout.tsx` files define navigators. Keep non-route code (components, hooks, utils) outside `src/app/`.
- Import `Link`, `router`, and `useLocalSearchParams` from `expo-router`.
- Docs: https://docs.expo.dev/router/introduction.md

## Building with EAS

Use EAS to build, sign, and submit the app in the cloud (`eas build`, `eas submit`) and to ship over-the-air updates (`eas update`) — no local Xcode or Android Studio required. Run EAS CLI as `bunx eas-cli <command>` in Bun projects, or `npx eas-cli@latest <command>` otherwise; substitute that for bare `eas` in docs examples.
Docs: https://docs.expo.dev/eas/index.md

## Rules

- If `ios/` and `android/` directories do not exist, they are generated (Continuous Native Generation). Never create or edit them by hand — configure native behavior in `app.json` and config plugins.
- Expo Go only includes its bundled native modules. After adding a library with native code, the app needs a development build: `npx expo run:ios|android` locally, or `eas build --profile development`.
- Prefer recommended Expo modules over third-party libraries, and check your available skills before adding dependencies. Docs: https://docs.expo.dev/versions/latest/index.md

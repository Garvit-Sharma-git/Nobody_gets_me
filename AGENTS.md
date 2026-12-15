## Project rules: Nobody Gets Me

Nobody Gets Me is a personal clarity app for adults aged 18 to 27, in the US first and then the UK, who feel confused by a friendship, a date or another relationship. Tagline: "Clarity before you react." Build to the product ideology PRD (`docs/product-ideology-prd.md`, kept on the owner's machine and out of git); `docs/core-app.md` maps it to the code. Not a therapist, not a friend or companion, not a judge, not a dating or pickup coach, not a generic chatbot, not an engagement machine. These rules apply to every change:

- Never label the user or anyone they describe: no "toxic", "narcissist", "avoidant", attachment styles or diagnoses, in UI copy, prompts or AI output. Name thoughts, never people.
- The person makes every choice. Feelings, needs, facts and assumptions are suggestions they can change; the app never picks the next step for them.
- A session starts with free text and never requires a category. Ask follow-up questions only when essential context is missing: two at most, one per screen, each with its reason and a Skip.
- Perspectives never force a positive reading, never dismiss the concern, and never invent context. When someone describes abuse or control, name the concern plainly, point to help, and leave perspectives out.
- Tone is warm, calm and tentative ("One possibility is…", "Based on what you've shared…"). Never "overreacting", no alarming labels, no red or green judgment colours. US English copy.
- Crisis resources must always be reachable and never sit behind a paywall. Helplines come from `src/features/safety/helplines.ts` and follow the phone's region; re-verify every number before release.
- Check what the person writes with `detectSafetyConcern` on the device before any AI call. A crisis opens the support screen and no analysis; abuse goes through `withSafety`.
- Never build streaks, scores, feeds, personas or companion behaviour. The AI has no name, avatar or backstory, and every session ends at a Clarity Card readable in under a minute. Progress is plain counts only.
- The only notifications are revisit reminders the person asks for: never between 10 pm and 8 am, nothing personal on the lock screen, never "We miss you" or anything that plays on insecurity.
- Free is 3 sessions a month; Plus is $5.99 a month or $39.99 a year. Plans appear only when a new session can't start or from Settings: never in the middle of a session, never on safety help, and saved cards are never locked.
- Never send what someone writes, their feelings or their cards to analytics, crash reports or logs.
- All AI calls go through Supabase Edge Functions, never directly from the app. Secrets such as AI provider keys and the Supabase service-role key live only in Edge Function secrets; `EXPO_PUBLIC_*` values are public. Remove emails and phone numbers (`maskSensitive`) before anything is sent.
- The privacy notice names the AI provider. Bump `PRIVACY_NOTICE_VERSION` whenever its meaning changes.
- Persist the auth session only through `src/lib/encrypted-storage.ts`.
- An unsaved session lives only in memory, and closing the session stack clears it. Keep a session only when the person saves its card, through `secureJSONStorage`.
- Screens talk only to `reflectionEngine`. Keep the demo engine's output valid against `src/features/reflect/engine/schemas.ts`, because the real AI must meet the same contract (see `docs/core-app.md`).
- Safety and thinking-habit patterns must accept curly apostrophes (’), which phone keyboards type by default.
- Run `npm run check` (typecheck, lint, tests) before declaring a task done.

## UI and design rules

People use this app while upset, so every screen should feel calm, modern, private and human. Keep the interface quiet: warm neutrals, few emojis, one primary action per screen, and progressive disclosure (show the suggestions first, keep more options behind "More"). See `docs/onboarding.md` for the reasoning.

- Light theme only. Use the tokens in `src/theme` and `ThemedText` variants; don't hard-code colours, font sizes or spacing, and check any new colour pairing for WCAG AA contrast.
- Show, don't tell: one short headline, at most one short line under it, and let a visual or interaction do the explaining. No paragraphs.
- Use springy `PopIn` only for moments of delight (the card landing, a finish); use `FadeIn` and critically damped motion everywhere else. Never animate full-screen backgrounds.
- Build touchables from `Button` or `PressableScale`, so every press gets instant feedback.
- Keep the primary action at the bottom; back or close top left; "Need help?" reachable from every screen.
- The bottom bar holds Home, History and Settings, with nothing in the middle. A Clarity Session opens above the tabs as its own stack in `src/app/(app)/session`, and every step uses `SessionFrame`: the X home on the left (it asks first once something is written), progress in the middle, help on the right.
- The tab bar floats over the content. Every tab screen uses `<AppScreen tab>`, which leaves room for the bar and its safe area; without it, the bar covers the last item.
- Respect reduced motion (`useReducedMotion`), and stop decorative animations when their screen is out of view.
- Play haptics only through `src/lib/haptics`, and only for choices, confirmations and completions.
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

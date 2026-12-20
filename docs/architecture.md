# Architecture

The app follows clean architecture: the rules of the product sit in the middle and know nothing
about React, Expo, storage or the AI. Dependencies only point inward.

```
app, presentation  →  composition  →  infrastructure
        │                  │                │
        └──────────────────┴── application ─┘
                                   │
                                 domain
```

| Layer | What it holds | May import |
| --- | --- | --- |
| `src/domain` | Types and rules as plain functions: the taxonomy, safety check, masking, cards, plans, reminder times, helplines, privacy notice | `domain` only, and no packages |
| `src/application` | Use cases (the guide, calls, dictation, saved cards, delete everything) and the **ports** they need | `domain`, `application` |
| `src/infrastructure` | Adapters that implement the ports: AI engines, Supabase, encrypted storage, the persisted stores, speech, photos, notifications, biometrics | `domain`, `application/ports`, packages |
| `src/composition` | The one place that picks real adapters and hands them to the use cases | everything but screens |
| `src/presentation` | Components, hooks, theme, haptics, and each feature's UI | `composition`, `application`, `domain` |
| `src/app` | Expo Router screens | the same as `presentation` |

`npm run lint` enforces this table (see `layers` in `eslint.config.js`), so an import that crosses
a boundary fails the check.

## How a feature fits together

Setting a revisit reminder, from the inside out:

1. `domain/reminders/revisit.ts` works out the time, and keeps it out of the night.
2. `application/ports/reminder-scheduler.ts` says what the app needs from the phone.
3. `application/cards/saved-cards.ts` schedules the new reminder, cancels the old one and updates
   the card.
4. `infrastructure/device/reminders.ts` does the scheduling with `expo-notifications`.
5. `composition/use-cases.ts` joins them as `savedCards`.
6. `presentation/features/revisit/components/reminder-picker.tsx` calls `savedCards.remind(…)`.

## Conventions

- **State.** The zustand stores live in `infrastructure/stores`, and screens get them from
  `composition/stores`. Use cases see only a `Port` with `getState()`, typed in
  `application/ports/state.ts`, so a test can pass a plain object.
- **Saved data.** Changing what a store saves needs a higher `version` and a `migrate`. Never rename
  a store's `name` (`ngm.…`): it's the key people's saved cards are under.
- **Long-running work**, such as a call or voice typing, is a plain controller in `application`.
  The hook in `presentation` only starts it, watches it and stops it.
- **Words.** What the guide says is in `application/guide/guide-lines.ts`. Labels are in
  `domain/clarity/taxonomy.ts`, and icons and colours for them stay in `presentation`.
- **Tests.** Rules and use cases are tested with fakes in `__tests__/use-cases-test.ts`; the flow
  tests run the real app with only the native modules replaced.

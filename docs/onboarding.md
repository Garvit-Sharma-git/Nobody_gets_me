# Onboarding

People should get what the app does by doing it, not by reading about it. Seven quick, hands-on
screens, with no sign-up before the first session. Only the promise step is required.

| Screen | What people see | What it records |
| --- | --- | --- |
| Welcome | "One text. A hundred theories." A reply that just says "k.", and worries crowding in around a knotted thread. "Untangle it" pulls the thread straight and opens the game by itself. It doesn't explain the idea: the game is the one place that's taught. | Nothing |
| Know it, or guessing? | A thought on top, numbered "1 of 3", and two piles under it on the same stage: "I'm guessing" on the left, "I know this" on the right. Drag the thought toward a pile, or tap the pile. The first card leans each way once to show it moves, the pile it's heading for lights up, and each pile keeps what was put on it in view. The last thought is both, so it's split at the end, on the same two piles, with no separate result screen. Skip is top right. | Nothing |
| Here's the deal | "An AI guide helps you see a situation more clearly. You make every choice." Then the privacy notice, one tap away; a note that this isn't emergency help, with the local crisis and abuse lines; and not a therapist, not a friend or companion, not a judge. "I'm 18 or older", and a quiet "I'm under 18" that asks twice. | Adult confirmed, privacy notice version and time, safety note seen |
| What would you like help with? | Optional: dating and relationships, friendships, saying things clearly, replaying things. "Skip" until one is picked. | What they picked |
| What do you usually do? | Optional: retype it, ask the group chat, replay it at 2 a.m., go quiet. | Nothing. It words the next screen and is never saved, and the screen says so. |
| A call in the evening? | Optional: "A few minutes to talk over your day." Times from 6 pm to 9:30 pm, 8 pm picked to start. "Call me at 8:00 pm" asks for notification permission and sets it; "Not now" leaves it off. Where it can't ring (a browser, or notifications off) the screen says so and "Continue" moves on. | The time, only on a yes |
| Your card | A headline that fits what they do, "Say what happened. Get a card like this.", and an example Clarity Card that fits what they picked. "Start my first session" opens the chat; "Look around first" opens Home. | Onboarding complete |

The scene's worries, the game, the habits with their closing headlines, and the example cards are
in `src/presentation/features/onboarding/content.ts`. Most other words are in each screen and in
`src/presentation/features/onboarding/components`; the interest labels are in `src/domain/clarity/taxonomy.ts`.

## Choices worth keeping

- **The pull is the "aha", not a trick.** No streaks, countdowns, made-up numbers, reviews or
  research claims. Don't show a university, clinic or study unless it really backs the app.
- **Nothing is asked before consent.** The questions come after the promise step, and a link
  straight to one of them goes back to the start.
- **Help before anything else.** On the promise step the notice and the help lines come first, so
  they're on screen before anyone taps, even on a small phone.
- **No right answers.** The sorting game has no score, and shows the same takeaway whichever side
  someone picks. A takeaway names the thought it's about, because the next one is already on top,
  and never says a worry isn't true. Habits are things people do, never a type of person.
- **A double tap never decides anything.** Every step's buttons sit in the same place, so a new
  screen ignores taps for its first half second, the sorting buttons do the same for each new
  thought, and a button that changes waits for the scene.
- **One stage.** Scenes play on a deep teal panel (`Stage`), where the pastels stand out. The app
  stays light around it, and only the scene moves, never the background.
- **Reduced motion:** everything appears in place, and every swipe has a button.
- **Screen readers hear what a tap changed.** iPhones ignore live regions, so `announce` says it.
- **The icon and splash are the same thread.** The knot that pulls out into a line, on the stage's
  deep teal. `UntangleMark` is the same shape inside the app, and on Android's reminders. At launch,
  `LaunchCover` swaps the phone's splash for an identical copy that melts into the first screen. If
  you change the splash in `app.json`, change the copy too; a test compares them.

## Special cases

- **Under 18:** a kind "Come back at 18" screen with the local youth lines. The result is saved,
  so going back doesn't reopen onboarding. Development builds add "Developer: restart onboarding"
  there, so testing this path never locks you out; store builds have no way past it.
- **Updated privacy notice or withdrawn consent:** bump `PRIVACY_NOTICE_VERSION` when the
  meaning changes. Returning people see "Before you continue" and agree again, or delete their
  data instead. That clears everything, as "Delete everything" in Settings does, and starts again
  at Welcome. Onboarding's first route shows this step in place, because the route guards swap the
  onboarding group in during the same render, before a redirect could run.
- **Help:** the promise screen shows the local lines. After onboarding they live in Settings, and
  appear by themselves whenever crisis or abuse words come up.

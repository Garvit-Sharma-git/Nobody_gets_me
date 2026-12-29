# Onboarding

People should get what the app does by doing it, not by reading about it. The journey follows five
moments: recognition (the hook), discovery (the exercise), trust (what it does and doesn't do),
anticipation (an example card that fits them) and value (their first real session). Every screen
serves one of them; none is there to make onboarding longer. There are no plans in onboarding:
Plus purchases are off (`docs/plans.md`), and once they launch, Plus is offered after a first real
Clarity Card.

## Before an account

| Screen | What people see | What it records |
| --- | --- | --- |
| Hook (`auth/index`) | "Nobody Gets Me", three worries drifting slowly round a brain, "One text. A hundred theories." and "Let's figure out what actually happened." **Let's untangle it** pops the worries into "Clarity." (under a second) and opens the age step. **Already have an account? Log in** goes straight to logging in. | Nothing |
| Age (`auth/age`) | A birth month and year, asked neutrally, and the day only if they'd turn 18 this month. Under 18 goes to the under-18 screen before any email. | Only that they're 18 or older (`adultConfirmedAt`), never the date |
| Exercise (`auth/try`) | "A QUICK EXERCISE · What do you actually know?" A sent message with no reply, and three thoughts. Picking one explains it right under it: "That's a fact." or "That's an assumption.", the same calm colour either way. It can be changed; Skip is top right. | Nothing: made up, never scored, saved, sent to the AI or used for anything else |
| Sign up (`auth/sign-up`) | "Let's make this yours." **Continue with Google**, **Continue with email** (which opens the form), and **I already have an account**. | The account (see `docs/accounts.md`) |

The exercise and sign-up are behind the age step, so a link straight to either goes to it first.

## Onboarding's six steps (signed in)

The progress bar counts these six only, with the step's name under it; signing in, the age step
and the email link aren't part of it, and going back moves it back.

| Step | Label | What people see | What it records |
| --- | --- | --- | --- |
| 1 (`onboarding/index`) | Consent | "A space to figure things out." Three rows, "A few things worth knowing", the privacy notice one tap away, and **I agree**: the only required tap. | Consent to this notice version, with the time, once the account confirms it |
| 2 (`onboarding/preferences`) | Interests | "What tends to get stuck in your head?" Replaying conversations, Decisions, Work and school, Dating, Friendships and family, Saying things clearly: up to three, or none. | Interests |
| 3 (`onboarding/support`) | Support | "When something is bothering you, what helps most?" Just listen, Help me understand, Help me decide, Help me find the right words: one, or none. | Support mode |
| 4 (`onboarding/preview`) | Your Card | "Imagine seeing things this clearly." The real Clarity Card component, labelled "Example Clarity Card", for the first interest they picked (or, with none, their support mode, or else the general one). Each part's label can be tapped to say what it means. | Nothing |
| 5 (`onboarding/evening`) | Evening | "A call in the evening?" "A few minutes to talk over your day." Times from 6 pm to 9:30 pm, 8 pm picked to start. **Call me at 8:00 pm** asks for notification permission and sets it; **Not now** leaves it off. Where it can't ring (a browser, or notifications off) the screen says so and **Continue** moves on. | The time, on this phone, only on a yes |
| 6 (`onboarding/ready`) | Start | "Your first session starts here." The guide's first question, as it will open. **Start my first clarity session** opens a new, empty session in the chat; **I'll explore first** opens Home. | Onboarding finished, once the account confirms it |

Every step but the evening call goes on only once the account has saved it. If it can't (offline, say), the step stays,
the choices stay as they were, and it says "We couldn't save your progress. Check your connection
and try again." with **Retry**, which sends the same save again.

What people pick lives with their account (see `docs/accounts.md`), so logging out, a new phone or
a reinstall never means onboarding again, and someone who finished before isn't sent through it
again. Settings → Your starting point changes both, with one **Save changes**: "These preferences
guide how new Clarity Sessions begin. They won't change conversations you've already started."

## What the choices change

- **Support mode** shapes every turn of a session, not just the first. Each new session takes a
  copy of the preference (`understand` when none is picked), the guide sends it as `supportMode`
  with every request in that session, and the AI Worker puts the mode's exact instruction into the
  system prompt, after the tone and safety rules, which always win (`worker/src/prompts.ts`). A
  session already started keeps its copy when the preference changes; a session from before
  support modes takes one copy from the current preference, once. It also words the opening
  question (`openerFor` in `src/application/guide/guide-lines.ts`). A call is the same session
  spoken aloud, with the same copy.
- **Interests** pick the example card and the starter prompts in a new chat: three, above the
  empty message box, in two rows at most. One for each interest in the order picked, then general
  ones (`src/domain/clarity/starters.ts`). A tap puts the words in the box with the cursor at the
  end; nothing is sent until the person sends it. Typing, or the close button, hides them for the
  rest of that chat; a new chat brings them back. They never show in a chat that already has
  something said, and nothing about them is saved.
- The example cards and the exercise live in `src/presentation/features/onboarding/content.ts`;
  the interest labels in `src/domain/clarity/taxonomy.ts`.

## Choices worth keeping

- **Nothing to buy in onboarding.** No plans, trials, countdowns or scarcity.
- **The pull is the "aha", not a trick.** No streaks, made-up numbers, reviews or research claims.
- **Nothing is asked before consent.** The questions come after the consent step, and a link
  straight to one of them goes back to it. Seeing or reading the notice is never agreeing to it.
- **No right answers.** The exercise has no score, explains whichever thought is picked, and never
  says a worry isn't true.
- **A double tap never decides anything.** Every step's buttons sit in the same place, so a new
  screen ignores taps for its first half second.
- **Reduced motion:** everything appears in place, and the hook clears at once.
- **Screen readers hear what a tap changed.** iPhones ignore live regions, so `announce` says it.
- **The icon and splash are the same thread.** `UntangleMark` is the same shape inside the app. At
  launch, `LaunchCover` swaps the phone's splash for an identical copy that melts into the first
  screen. If you change the splash in `app.json`, change the copy too; a test compares them.
- **No analytics.** Nothing about onboarding is measured or sent anywhere.

## Special cases

- **Under 18:** a kind "Come back at 18" screen with the local youth lines. The result is saved on
  the phone and comes before everything else, so no address, refresh, going back, log-in or Google
  account gets past it, and logging out keeps it. Development builds add "Developer: restart
  onboarding" there; store builds have no way past it.
- **Signed in without an age on the account** (someone new from Google's log-in screen, or an older
  account): onboarding opens on the same age step. Under 18, a Google account that sign-in just
  made is deleted and signed out, with no record made (see `docs/accounts.md`); an established
  account is blocked, on the account too, but never deleted by itself, and the under-18 screen offers Delete my account
  and Log out.
- **Closed or refreshed mid-way:** before agreeing, they come back to the consent step; after it,
  to the questions with their picks. On the web, a refresh stays on the same step.
- **Updated privacy notice or withdrawn consent:** bump `PRIVACY_NOTICE_VERSION` when the meaning
  changes; that's the version people agree to from then on. Someone who already agreed isn't asked
  again for that alone (the owner's decision): an agreement counts while its version is
  `CONSENT_STILL_VALID_FROM` or later (`src/domain/privacy/notice.ts`, now the first published
  policy, `2026-12-28.1`). Only a real update to the policy or terms moves it up. Then returning
  people see "Before you continue" once after they log in, agree once, or delete their data instead, which clears how the account set up the app and this
  phone, and starts onboarding again. If the account can't be reached, nothing is deleted and it
  says so. Withdrawing in Settings reaches the account first, so another phone can't go on without
  it. Onboarding's first route shows these steps in place, because the route guards swap the
  onboarding group in during the same render, before a redirect could run.
- **Help:** help lines live in Settings and appear by themselves whenever crisis or abuse words
  come up. The consent step doesn't list them (the owner's decision).

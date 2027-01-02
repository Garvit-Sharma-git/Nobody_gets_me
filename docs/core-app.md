# The core app

The app follows the product ideology PRD (kept privately, out of git): a personal clarity
app for confusing human situations, for adults aged 18 to 27 in the US first, then the UK.
Tagline: **Clarity before you react.** Not a therapist, not a companion, not a judge, not a
dating coach, and not an engagement machine. Every session ends at a Clarity Card.

## Accounts

Everyone signs up or logs in before onboarding: email and password, or Google. Sign-up asks for a
birth month and year first, so nobody under 18 gives an email. See `docs/accounts.md`.

## Navigation

Four tabs in a floating bar: **Home**, **Chat**, **History** and **Settings**. On each, the call
button is top right. On the Chat tab the
bar settles into a small pill of icons, so the conversation has the room, and grows back with its
labels on the others; screen readers hear each tab's name either way. Help lines live in
Settings ("Need help now?") and appear by themselves whenever crisis or abuse words come up.

## Home

"Clarity before you react." The panel at the top is a gentle **thought for today**, a different
one each time the app opens (`src/domain/wellbeing/quotes.ts`; written for the app, in its tone).
Its words drift in one by one, golden at first, then stay still while a few sparkles twinkle; a
tap plays them again, and with reduced motion nothing moves. Behind them is a small scene that
follows the time of day: a sun in the morning and afternoon, a moon in the evening. Below it are
**Start a chat** (or **Continue your chat**) and two tiles: the **one-minute pause**, with the
chosen animal asleep, and **Talk it out loud**, which starts a call. The free sessions left are counted in
Settings, and saved cards in History. The Chat tab opens on an empty box, with three starter
prompts above it, in two rows at most: one for each interest the person picked, in their order,
then general ones. A tap only fills the box, with the cursor at its end; typing or the close button
hides them for that chat, and a new chat brings them back. The guide's first question, and every
turn after it, follow the session's support mode (see below and `docs/onboarding.md`).

The pause (`src/app/(app)/pause.tsx`) starts only when the person taps Start: six slow breaths,
in for five seconds and out for five (`src/domain/wellbeing/pause.ts`). The person
picks a round cartoon animal (cat, puppy, bunny, panda, fox or penguin; kept for next time). It
closes its eyes, swells as they breathe in and settles as they breathe out, with rings and specks
of air around it, and gentle taps follow the breath so it works with eyes closed
(`BREATH_PULSES`). With reduced motion the animal stays still. The screen stays on until it's
over. It can end early, and nothing about it is saved or counted. A revisit the person asked for
waits at the top when it's due.

## A Clarity Session: a conversation

The session is the Chat tab (`src/app/(app)/(tabs)/chat.tsx`). The person shares what's on their
mind, and the guide talks it through with them, like a calm person would: one thing at a time,
at most one question per turn. Over the talk it helps them notice what they feel and need, what
they know and what they might be guessing, other ways to see it, and what they might do. It
never picks a step for them. The flow lives in one controller, `src/application/guide/guide.ts`,
shared with calls; the fixed lines are in `src/application/guide/guide-lines.ts`, and each reply
comes from the engine's `converse`.

| Part | What the guide does | What the person can do |
| --- | --- | --- |
| What's on your mind? | Asks, with an empty box to write in. | Type it however it comes out, say it with the mic, or add the words from a screenshot. |
| Talking it through | Reflects back, tentatively, and asks one gentle question at a time. Abuse or control is named plainly, once, with the right help lines. | Reply in their own words, as long or short as they like. "Make my card" sits above the box the whole time. |
| The offer | When things seem clear, and after `OFFER_AFTER` (8) replies at the latest, it offers the card ("Or we can keep talking"). It never ends the talk itself. | Say yes, ask for the card, tap "Make my card", or keep talking. |
| Clarity Card | Lays the whole conversation out: feelings, needs, what they know and might be assuming, other ways to see it (none for abuse), and the next step if they named one ("I'll just ask her" becomes the note). | Choose a next step on the card if they like, save it, make a small edit, flag it, or finish without saving. |
| Close | "You don't need to solve the whole situation right now." | A revisit reminder, "Help me say it" for Ask, Express and Boundary, and Done. |

A session counts toward the month's free ones when its card is made, not when the talk starts;
the Worker checks the limit on the first reply. The AI reads the latest `MAX_TURNS` messages.

Outside the message box, the photo button (left) reads the words in a screenshot and the mic
(right) turns speech into text, as the person speaks. Either way the words land in the box for
the person to check and change; nothing sends by itself. Both use the phone's own recognition,
on the phone where it can (`src/infrastructure/device/photo-reader.ts` with Apple's Vision or Google's
ML Kit; `src/application/dictation/dictation.ts`), so both need a development build. In Expo Go
each explains that, and the person types instead.

A small lock at the top says the chat is private and that only saved chats are kept, encrypted on
the phone. The guide's words sit on the left in white bubbles with a thin border and no avatar, one
bubble per paragraph; the person's sit in soft grey bubbles on the right, with "Read" under the
latest once the guide has it. A quiet time ("Today 5:16 PM") marks where the chat began and any gap
of two hours or more.

Coming back to the chat after two hours without a word, the guide starts afresh itself: a greeting
for the time of day ("Good evening. What's on your mind?") if nothing was written or the chat was
saved or finished, or "Welcome back. Do you want to pick up where you left off, or start fresh?",
with Keep going and Start fresh, if an unsaved talk is still open. These lines are kept out of what
the AI reads, they're asked once, and the help lines are never interrupted.

The conversation stays in memory while the app is open, so switching tabs never loses it. "New
chat" clears it (asking first once something unsaved is written), and Done starts the next one
fresh. Saving keeps the card together with the whole chat.

Crisis words, checked on the phone before any AI call, end the session with free help lines and
no analysis. Abuse or control is named plainly with the right lines first.

## Calls

The first time, the call button (top right on the tabs) opens **Choose a voice** as a sheet from
the bottom: Female and Male tabs, each with one voice, Clear (the owner's decision), described by how
it sounds and backed by a Cartesia voice (or the phone's best voice of that kind without the
Worker), with a sample to hear. A voice picked before, Calm or Warm, becomes the clear voice of the
same kind (`offeredVoice` in `src/domain/calls/voices.ts`); old calls still say which voice they
were in. Phones don't say whether a voice
is female or male, so `src/infrastructure/device/speech-voice.ts` reads it from the voice's name,
and moves a neutral voice's pitch where the phone has none of that kind. The choice is saved, so
later calls start straight away; Settings → Call voice opens the same sheet to change it. Then
the call:

- The guide talks the situation through out loud, the same conversation as the chat. The
  person talks; the phone turns it into text live, and a pause ends their turn, as on a phone
  call.
- The card comes the same way as in the chat: "yes" when the guide offers it, or asking for it
  ("make my card"). Staying quiet is fine: the call keeps listening, with no nudge, and the
  guide never moves on by itself.
- When something goes wrong (the voice can't say a line, or an answer fails unexpectedly), the
  call pauses on **PAUSED** with a plain note and **Try again**, which says the line again or
  lets the person say theirs again. Nothing said is lost, and no stand-in voice or reply is used.
- Three controls only: **Speaker** (loudspeaker or earpiece on iPhone; elsewhere a quieter
  voice), **Mute** (the phone stops listening) and **End**.
- Crisis words stop the questions; the guide points to the help lines shown on screen.
- When the card is ready the call ends, and "See your Clarity Card" opens the whole conversation
  in the Chat tab to look over and save. A call ended early picks up in the chat where it left
  off. A call has its own conversation, so it never disturbs a chat in progress until the person
  chooses to open the call there.
- Every call is saved to **History → Calls** with its transcript, encrypted on the phone (and with the account, end to end, if the history on every device is on), and can
  be turned into a card later or deleted. The audio is never kept.

**Remote voice is off for now** (`ENABLE_REMOTE_VOICE` in the app, `CLOUD_VOICE` in the Worker),
until Cartesia's data terms are confirmed; `worker/README.md` lists what that takes. Until then the
last paragraph of this section is how calls and voice typing work, for everyone.

With remote voice on, the voice is Cartesia's (`src/infrastructure/voice/`), which also works
in Expo Go:

- **Speaking:** each line goes to the Worker's `POST /speak`, which asks Cartesia (`sonic-3.6`)
  for it in the Cartesia voice set for that choice (`CARTESIA_VOICES` in `worker/wrangler.jsonc`)
  and streams back an MP3. It's kept in the app's cache only while it plays.
- **Listening:** `expo-audio`'s live microphone stream sends 16-bit sound over a WebSocket to the
  Worker's `GET /listen`, which hands it straight to Cartesia's streaming speech to text
  (`ink-whisper`) with the key added. Words come back as the person talks, and the app still
  decides when a pause ends their turn. Voice typing in the chat uses the same path.
- **In the web app** (the `.web.ts` versions): the line's MP3 plays from memory through one audio
  element, which the first tap on the page unlocks so the browser allows sound. The microphone is
  read by an AudioWorklet, brought to 16 kHz, and streamed the same way. A browser can't add
  headers to a WebSocket, so its ticket travels as a second WebSocket protocol (`ticket.<ticket>`)
  beside `nobody-gets-me`, never in the address, and the Worker only listens to pages in
  `ALLOWED_ORIGINS`. Browsers can't use an earpiece, so Speaker off makes the voice quieter.
- **Tickets:** the account's token never goes in a WebSocket's opening headers. Each turn first asks
  `POST /listen/ticket` for a ticket that opens `/listen` once, within 30 seconds; sound heard in
  the meantime waits on the device.
- Nothing is recorded: not on the phone, not in the browser, not in the Worker, and the Cartesia
  key never leaves the Worker. The guide only ever speaks in the Cartesia voice: if it
  can't be reached, the call pauses with Try again. Listening still falls back to the phone's
  own recognizer, on the phone only, and a failed listen moves the call to typing.

With remote voice off, the device's own voices speak and listening uses `expo-speech-recognition`,
which needs a development build. Both work on the device or not at all: a recognizer that would send
sound to Apple, Google or a browser's maker isn't used, nor is a voice that would send the guide's
lines away. No browser qualifies for listening. In Expo Go, and wherever the phone can't listen, the person types their
replies and the guide still speaks.

### The evening call

An opt-in check-in that rings once a day. It's off unless the person says yes on onboarding's
"A call in the evening?" step or turns on Settings → Evening call, and they pick the time: every
half hour from 6 pm to 9:30 pm, well before the quiet hours. The phone shows a notification that
says only "Your evening call is here, if you'd like it." Tapping it opens an incoming-call screen,
"How did today go?", with **Answer** and **Not tonight**. Not tonight closes it and nothing
follows: no second ring, no "you missed" note. Answer starts an ordinary call (the voice sheet
first, if no voice is picked yet) that opens with `EVENING_OPENER` instead of "What's on your
mind?", then runs the same guide, safety checks and card. It counts as a session like any call,
so with no free sessions left Answer does what any call does then. The schedule is one repeating
notification (`evening-call`), cancelled by turning it off, logging out or deleting everything.
It's a notification, not a real phone call: the phone doesn't ring through CallKit or Android's
call screen.

## Other screens

| Screen | What it holds |
| --- | --- |
| History | Two tabs. Chats: plain counts (cards saved, revisited, conversations had, boundaries set, resolved), search once there are four, and every saved chat newest first. Calls: every call with its length, voice and transcript. |
| Saved chat | The card, Edit, Share (as text), Help me say it, a reminder, "Looking back", the whole conversation (collapsed), a flag and a two-tap delete. |
| Revisit | Did you take the next step? What happened after that? Do you see it differently now? "This feels resolved". Every answer is optional and joins the card. |
| Help me say it | The person's draft and a suggested version side by side. "Keep mine" and "Use this one" are equal choices; both copy. Nothing is ever sent. |
| Admin | `/admin`, for the owner, opened by its address and linked from nowhere: totals (accounts, active today, this week and this month, asked for Plus, subscribers) and every account, narrowed by All, Active, Asked for Plus or Subscribers. The AI Worker decides who sees it; anyone else sees a page that isn't there (`docs/privacy-requests.md`). |
| Feedback | Not helpful, Got it wrong, Felt judgmental, Unsafe or harmful, and an optional note. "Unsafe" shows help lines. Kept encrypted on the phone until the backend exists. |
| Plans | Off for now: `ENABLE_PLUS_PURCHASES = false` hides every plans screen and purchase, and a link to one goes Home. The code is kept for when a store is connected and the owner approves (see `docs/plans.md`). |
| Settings | The last tab. App lock, Face ID or fingerprint, privacy notice, call voice, the evening call and its time, revisit reminders, your starting point (interests and what helps most), plan, help lines, download my data (`/your-data`: one file, as text or JSON, made on the phone), delete all saved chats, delete all calls, delete everything, withdraw consent. |

## Rules that shape the experience

- **Nothing that hooks.** No streaks, scores, feeds, personas or guilt. Progress is counts only,
  and nothing goes down when someone takes a break.
- **Reminders only when asked.** The evening call rings only once the person turns it on and
  picks a time, never after 9:30 pm. A revisit reminder is scheduled only when the person picks a
  day. It says "You asked to revisit this today. Would you like to check in?", never arrives
  between 10 pm and 8 am, and shows nothing personal on the lock screen. If notifications are
  off, it waits on Home.
- **A free trial: two sessions, once.** A session counts the first time the AI answers in it; a
  free chat goes up to eight replies, then its card, and a free call up to two minutes, then its
  card. The AI Worker enforces the sessions and replies (`docs/plans.md`), so nothing on the phone
  can lift them. When they're used up, the chat says so ("You've used your free Clarity
  Sessions."), and offers only two ways on: View saved Clarity Cards and Return to Home. No purchase is offered anywhere
  while Plus is off, and saved cards and help are never locked.
- **Support modes.** Each new session takes a copy of how the person likes to be helped (just
  listen, help me understand, help me decide, help me find the right words; `understand` when
  none is picked). Every request in that session sends it as `supportMode`, and the AI Worker puts
  its instruction in the system prompt, after the tone and safety rules, which always win. Changing
  it in Settings affects new sessions only.
- **The app lock** covers sheets too. After five wrong PINs each further try waits, from 30
  seconds up to 15 minutes. A forgotten PIN can't be read back, so "Forgot your PIN?" logs out and
  clears the phone. If the keystore can't be read, a phone with a lock set stays locked. The PIN is
  kept only as a salted scrypt hash (`src/infrastructure/storage/pin-hash.ts`), in the keystore on a
  phone and the encrypted storage in a browser. A lock set before scrypt is upgraded the next time the app opens, with the same PIN. The
  lock keeps out someone holding the phone; four digits can't stop someone who can copy the hash.
- **Android never backs the app up** or copies its data to a new phone
  (`plugins/with-no-android-backup.js`), so what people save stays on the one phone. Saved cards and
  calls are sealed with a key that can't leave the phone, so a copy could never be opened. A new or
  reset phone starts with no saved cards; the account brings back only how the app was set up.
- **Safety words count everywhere**, not only in the first message: later replies, reworded lines,
  card edits, look backs, message drafts and feedback are all checked on the phone. Phrases the
  check must catch, or must let through, live in `__tests__/safety-phrases-test.ts`.
- **Unsaved chats are never kept.** They live in memory while the app is open. Saving keeps the
  card and the whole chat together, encrypted on the phone with AES-256-GCM; deleting removes
  both.
- **In a browser, saved cards, calls and feedback are encrypted the same way**, in IndexedDB
  (`src/infrastructure/storage/encrypted-storage.web.ts`). The key is made in that browser and
  can't be exported, so clearing the site's data clears the key and the cards together, and there's
  no way to recover them. It keeps saved words out of plain storage; it can't protect them from code
  running inside the page or from someone using the computer's own account. Cards saved in plain text
  by an earlier version are moved over the first time they're read, and the plain copy is removed
  only once the encrypted one has been read back.
- **Photos stay on the phone.** A photo the person picks is read on the phone, its words go
  into the message box for them to check, and the picker's copy is deleted straight away. The
  photo is never uploaded, sent to the AI or kept; only the words they send are used, with names,
  addresses, emails, numbers, links and handles hidden as usual. Voice typing records nothing either.
- **Safety comes first.** What someone writes is checked on the phone before any AI call. Crisis
  words open a support screen with free lines and no analysis. Abuse or control is named plainly,
  the right lines are offered, and other perspectives are left out (`withSafety`).
- **Helplines follow the phone's region** (`src/domain/safety/helplines.ts`): 988, Crisis Text
  Line, 911 and the National Domestic Violence Hotline in the US; Samaritans, Shout, 999 and the
  National Domestic Abuse Helpline in the UK; Tele-MANAS, 112, 181 and Childline in India;
  findahelpline.com anywhere else. Verify every number before launch.

## The AI engine

The app only talks to `reflectionEngine`, chosen in `src/composition/backend.ts`:

- **Demo AI:** rules on the phone, with a short scripted conversation, for the tests and for
  developers who set `EXPO_PUBLIC_DEMO_AI=1`. It never reaches people: a build without the AI set
  up says it couldn't reach the AI instead of answering with a script.
- **Real AI:** the AI Worker's `/reflect` (`worker/`), on with `EXPO_PUBLIC_USE_REMOTE_AI=1` and
  `EXPO_PUBLIC_AI_URL` once Firebase is configured. Personal details are hidden on the phone first.

**Hiding who people are** (`src/domain/privacy/mask.ts`): `createMasker` reads the whole request, so
the same person is `[Person 1]` in every turn, and hides street addresses, emails, phone and account
numbers, links and social handles as `[address]`, `[email]` and so on. The phone puts names back into
the answer, and a detail when the request held only one of its kind; what each stands for never leaves
the phone. Names come from a list (`names.ts`) and from the words around them ("my friend Zorin"), so
it isn't complete: a rare name with no such clue, a name in another script, workplaces, schools and
towns still get through. The Worker repeats it from copies in `worker/src/shared/`, for apps that
missed something. What must be hidden, and what must be left alone, is in `__tests__/mask-test.ts`.

The function receives `{ action, ...payload }`. Answers are validated against `src/infrastructure/ai/schemas.ts`.

| Action | Payload | Returns |
| --- | --- | --- |
| `converse` | `turns` (`[{ from: 'you' \| 'guide', text }]`, up to 30), `supportMode` | `{ reply, offerCard }`: the guide's next turn, under 500 characters, and whether things seem clear enough to offer the card |
| `follow-ups` | `text` | `{ questions: [{ text, why }] }`, zero to two; only the earlier step-by-step guide uses it |
| `clarify` | `text`, `answers` (the talk as up to 12 question-and-answer pairs), `supportMode` | `title`, `summary`, `topic`, `feelings`, `needs`, `facts`, `assumptions` (each with a `trap` quoting the person, or `null`), `unknowns`, `perspectives` (none for abuse), `honestQuestion`, `concern`, `reflection` (one warm line) |
| `draft` | `style` (`calm`, `shorter`, `ask`, `boundary`), `draft`, `nextStep` | `{ message, tip }`, in the person's own voice |
| `understand` | `step` (`feelings`, `sort`, `perspectives`, `next-step`), `reply`, current `feelings`, `needs`, `perspectives`, `supportMode` | `{ agrees, feelings, needs, add, perspective, nextStep }`: what the person's reply to a check means |

The real AI must meet the PRD's tone rules, with a test set before launch: warm and calm, never
"overreacting", no labels or diagnoses for anyone, tentative language ("One possibility is…",
"Based on what you've shared…"), feelings and needs offered as suggestions, and the next step
always the person's choice.

## Not built yet

- Voice notes and weekly reflection (P1).
- Understanding a screenshot beyond its words, such as who said what, and pattern insights (P2).
- Sign in with Apple, needed alongside Google before an iOS release (`docs/accounts.md`).
- Server storage and store payments: they need the backend and a development build.
- Storage will need a move: every saved card sits in one encrypted entry, and Android struggles
  with a single entry over about 2 MB. Move cards to SQLite before people save hundreds.

# The website

Two sites, both on Firebase Hosting from `firebase.json`:

| Site | Hosting target | Folder | Address |
| --- | --- | --- | --- |
| Website | `site` | `website/`, built by `npm run website:build` | `nobodygetsmee.com` and `www` |
| Web app | `app` | `dist/`, from `npm run build:web` (run before each deploy) | `app.nobodygetsmee.com` |

The website never opens the app itself: its buttons go to the app's sign-up (`/auth/age`) and
log-in (`/auth/log-in`) screens, at the address in `appUrl` in `website/src/facts.mjs` (the
`app-url` meta tag on every page). While you preview on `localhost`, those links go to the app's dev
server at `http://localhost:8081`.

## Copy: short lines, no paragraphs

Every page says what it needs in one headline and at most one short line, and lets a demo or a
visual do the rest: no explanatory paragraphs on Home, How It Works, Vision, About or Pricing.
The message is clarity and self-awareness: seeing your thoughts clearly, noticing the habits
behind them, and choosing your own next step. FAQ answers (closed until asked), Privacy, Terms
and the journal's articles are the places for longer text.

## The design: one continuous story, from a clutter of thoughts to clarity

The site tells one idea: something on your mind sets off a crowd of thoughts, and saying it out
loud, one question at a time, turns them into a clearer picture. It looks like the app, because it is the app's own theme: one warm, light sheet
of paper, white things on it, one deep teal, soft pastels as light, and a soft serif for what
matters. Someone arriving upset should find it calm, modern and private, never loud.

- **One continuous background.** Every page is Paper from top to bottom, footer included. No
  section paints a background of its own (no bands, no dark blocks); depth comes from white
  surfaces with warm shadows and from the Thought Field's soft pastel light. A test checks that
  nothing under `main` paints one.
- **One centre line.** Content sits in a 1240px container (60px side padding on desktop, 36px on
  tablets, 22px on phones). Headings are centred and at most 900px wide, supporting text at most
  720px, and every demo and visual is centred under them. From 1024px two passages split in two:
  the hero (its words on the left, the call on the right) and the session (its steps on the left,
  the phone on the right); narrower, both are one centred column.
- **Colours**, exactly the app's (`src/presentation/theme/colors.ts`), in
  `website/src/styles/tokens.css`: Paper `#FAF8F5`, Surface white, Surface Muted `#F1EDE7`, Line
  `#E2DCD3`, Ink `#1F1D1A`, Ink Muted `#625C53`, Ink Faint `#8F887D` (decoration and borders
  only), Teal `#2F6B6F` with Teal Soft `#E3EFEF` and Teal Bright `#4C9296`, the Stage `#123F43`
  (the deep teal panel) and the pastels Peach, Mint, Lavender, Butter and Rose. Teal is every
  primary button, every label and the "You:" message; the pastels tint what's known (mint), what's
  guessed (lavender) and what matters (butter), and glow softly behind things; they never carry
  text. No red or green judgment colours. Shadows are warm (`rgba(43, 33, 24, …)`), never grey.
- **Type**: Fraunces 600 (the app's heading face, with its optical sizes) for headings, the
  thoughts and the wordmark; Inter for everything else; both variable and self-hosted in
  `website/fonts/` (from `@fontsource-variable`, OFL).
- **The Untangle mark**: one thread in a knot that pulls out into a straight line, the app's own
  icon (`mark()` in `website/src/layout.mjs`, the same path as
  `src/presentation/components/untangle-mark.tsx`). It is the only logo. The favicon and touch
  icons are the app icon itself, the thread in lilac to peach on deep teal (`appIcon()`). The
  footer sets the wordmark large in Teal Soft.
- **Motion**: the Thought Field's own engine for the field, GSAP and ScrollTrigger for the
  sequences, CSS transitions for everything else (160ms buttons, 240ms UI, 280ms the menu,
  500–800ms sections), all eased out with no bounce. Scroll is never hijacked. On the homepage
  two things are held on screen (CSS sticky) while the story plays them: the phone, while a
  session plays in it, and the Clarity Card, while it assembles. Reduced motion turns every
  sequence off; every demo still works.

## The session, in the phone

Right after the hero, one phone is held on screen while six moments of a Clarity Session scroll
past it (`session()` in `website/src/components.mjs`, `website/src/styles/session.css`), each the
app's own screen drawn in real text, never a picture: Home (a thought for today, Start a chat),
the first message, the guide's one question, what's known on mint apart from what's guessed on
lavender with its thinking habit, the Clarity Card, and the same conversation as a call. One
short line beside each (`SESSION_STEPS`). Reaching a step (`data-story-mark="session-k"`, when
its top passes the middle of the screen) swaps the phone to its screen with a fade and a small
settle, and the screen's pieces come up in turn; earlier screens step back behind. It follows the
story's progress, the same both ways. The phone is `aria-hidden` and takes no tap or tab stop;
the steps carry the words. With reduced motion, or without the story, the phone shows the card
and every step reads. On phones the phone takes the top of the screen and each step the room
under it; from 1024px the steps run down the left and the phone holds on the right, drawn a
little smaller on short windows so it's always whole.

## The Thought Field

The field is the site's central visual: the message "Seen 8:42 PM · You: Hey, are we still
meeting today?" and the sixteen thoughts it sets off, from "Did I say something wrong?" to "Why
can't I stop thinking about this?". The words, their tier (prominent, supporting, a detail further
back), colour and place live in `website/src/scripts/thoughts.mjs`, shared by the browser, the
build, the rendered images and the tests.

`website/src/scripts/field.js` draws it. Every thought is real text, placed in a shallow 3D space
and drawn through one pinhole camera, so depth gives it size, light and parallax, and it stays
sharp at any size. On larger screens `field-gl.js` adds a Three.js layer through the same camera:
about 460 drifting particles and fine lines from each thought to the moment. It loads after the
thoughts are already moving, compiles its shaders before its first frame, and comes and goes as
the window crosses 768px. Phones get the same sixteen thoughts and motion without WebGL (and never
download Three.js).

## The hero: say it out loud, see it clearly

The hero says what the app is for before anything else, and leads with the call, the way most
people will want to start: the tagline as its label, "Say it out loud. *See it clearly.*" (the
second line in Fraunces' own italic, in teal), one line on what it's for ("Call and talk through
whatever's on your mind: a message, a decision, a thought on repeat…"), Start Free and "See a
call" (which jumps to the whole call below), and "Free to start, calls included. Not therapy, and
never a stand-in for it." From 1024px the words sit on the left and the call on the right;
narrower, the call follows the words, so a phone's first screen is the tagline, the headline,
what it's for and both buttons (checked at 390 × 844 and 360 × 800).

The call (`heroCall()` in `components.mjs`, `website/src/styles/hero.css`) is a phone on the
app's own call screen: the time and the voice ("Warm voice", described by sound, never named),
the mark in a teal circle whose light breathes while the guide speaks, the words appearing as
they're said, and Speaker, Mute and End. It plays a short call on a loop (`HERO_CALL`, about
something said at work, so the hero isn't about a text message): the guide asks, the person
answers, and the four thoughts around the phone (`HERO_THOUGHTS`, quiet italic pills) go into
the call two at a time as they're said out loud; when it ends, the Clarity Card it leaves
settles in at the phone's edge, then it starts again. Its clock only runs while the hero is on
screen, the tab is open and motion isn't held. It's `aria-hidden` and takes no tap; with reduced
motion it's the guide's first line, still. Nothing plays a sound.

The Thought Field stays out of the hero, so the call has the screen to itself: its thoughts and
the message aren't drawn there. As the hero leaves they come in from the edges and wait there,
quiet, until the session takes the message into its phone.

Thoughts never cover what you read or use. On the homepage the field measures the page's words
(line by line), controls, cards, the timer and the navigation, and a thought fades out before it
would touch any of them (by 14px), then back once it's clear. The Clarity Card, held on screen
while it assembles, the session's phone, and the card's rows are measured live, so a
thought waiting beside a row gives way the moment the row can be seen. The field is drawn behind
the page, and never takes a tap.

With reduced motion the field is still, the closing fields are calm, and nothing moves.

Every page with a field has a pause control in the navigation (WCAG 2.2.2). Its accessible name
is always "Pause motion" and `aria-pressed` says whether motion is held (a screen reader hears
"Pause motion, toggle button, pressed" while it is). A small visible tip, shown on hover and
keyboard focus and hidden from screen readers, reads "Pause motion" or, while held, "Resume
motion"; Escape puts it away. It holds every thought, the particles, every looping animation, and
everything the scroll moves (the homepage's story, Vision's stories) where it is; links and demos
keep working; on the homepage the held field scrolls away with the page, so nothing it holds ends
up over what you scroll to. Let go, everything eases on from where it was to where the page now
is. Looping animations also rest while they're off screen. With reduced motion there's nothing to
pause, so it isn't shown. The field reads the page's layout only after a scroll or resize
(and every half second), and once the opening is over and nothing is changing it draws every
other frame.

On the homepage the field is one fixed layer behind the whole page (`aria-hidden`, never taking a
tap), and the whole page tells one story with **one master controller**,
`website/src/scripts/story.js`: a single GSAP ScrollTrigger and a single progress value, 0 at the
top of the page and 1 when the final call to action is centred under the navigation. The Thought
Field, the session in the phone, the Clarity Card and the philosophy’s statements all read that one value
(`window.nobodyGetsMeStory`); nothing else on the homepage makes a ScrollTrigger or watches the
scroll to drive what you see.

The progress is the story's own timeline, not a share of the page's height. Each chapter is a
landmark on it (`data-story-at`: the progress when the chapter's top reaches the middle of the
screen), the card adds two (its hold starts at 67.5%, and its assembly is done at 85%), and
between landmarks the progress follows the scroll evenly. So the chapters keep the order they're
written in, and each owns its stretch of the story, whatever the screen. The value follows the
scroll, eased a little (the same both ways), and a load, refresh, link to a section or back and
forward sets it straight to where the page is. Each band moves the field to its state over its
first stretch and holds it there (`stateAt()` in `field.js`); `data-anchor` marks what the
thoughts gather around, and `data-story-mark` the points the session’s steps and the statements are
reached.

| Progress | Chapter | The field |
| --- | --- | --- |
| 0–12% | Say it out loud. See it clearly. Then the whole call: Some things are easier to say than to type. | Not drawn in the hero, which is the call's. As the hero leaves the thoughts come in from the edges and wait there, quiet, keeping clear of the call screen and its card |
| 12–40% | Here's what a session looks like. (the phone) | The message goes into the phone. The thoughts gather loosely either side of it and drain into it one by one over the first half of the band, as the person types them in; on narrower screens they wait at the edges |
| 40–52% | One moment. So many possible meanings. | They gather beside the reading they feed; the situation's own three thoughts float just under the tabs and change with the situation; choosing a reading brings its thoughts forward |
| 52–64% | What happened isn't always what you think happened. | The message becomes the demo's own message, the one thing known; the thoughts, every one a guess, line up beyond the assumptions' column |
| 64–85% | Leave with a clearer picture. | The card is held on screen. 64–68% the thoughts gather beside it, each by the row it will become, and the message comes back into the empty card; 68–71% its outline; 71–74% the situation and the feeling; 74–77% what's known, and the assumption, apart and still floating; 77–80% another perspective and what matters; 80–83% the next step, last, from below; 83–85% it settles into the finished white card. Each row's thoughts go into the card with it |
| 85–92% | You don't have to react right now (the one-minute pause). An AI that helps you think. Not one that thinks for you. | The finished card stays a moment to be read; the thoughts come back out of it and wait at the edges, far back and quiet, while you take the pause and read what the app is (its six statements rise in as you reach them) |
| 92–100% | Before you react, see it from another perspective. | Six calm thoughts, in order, either side of the message, around the last call to action; pricing follows, after the story has ended |

The card's hold is a runway (`clarityCard({ story: true })`): the card is `position: sticky` for
just what it needs, about 1.3 screen-heights of scroll to assemble and 0.6 more to be read, so on
every screen it's held from 67.5% to about 86% of the story. With reduced motion, or without
scripts, there's no runway.

The other pages' heroes (Vision, How It Works) and closing calls to action have a field of their
own (`heroField()`), the clutter turning calm on its own clock; it stops while it's off screen.
Nothing is drawn while the tab is hidden, and the WebGL drawing buffer is capped at 1.5× the CSS
size. When the screen's density changes (a window moved to another monitor, a browser zoom), the
buffer is made again at the new density and drawn at once, even while held, from wherever the
story already is; nothing restarts.

The interactive demos are DOM, so they work everywhere and stay accessible:

- **The perspective selector.** Changing the situation folds its readings back into the message and
  the next situation's readings branch out of its message, while the field stirs and its three
  thoughts change; a change made mid-move settles cleanly into the newest one. A reading can be
  looked at on its own (it comes forward; the others step back onto a deeper, still solid blue,
  well above AA); Escape lets it go.
- **The fact board.** The thoughts float loosely (each button holds still; only its face moves, and
  it rests while you point at it). The chosen one becomes the focus and flies into its column; known
  facts sit flat and still, possible readings keep floating, dashed. Escape, or choosing it again,
  lets go of a thought; after the last one, focus moves to "Try it again". No score.
- **The Clarity Card.** Its outline appears, then each section arrives as a dark fragment from
  beside the card and becomes a row, in order (the assumption floats in and stays a little apart;
  the next step settles in last, from below), and the whole card resolves to white. On the
  homepage that follows the story, in its band; elsewhere it plays in about four seconds when the
  card comes into view. Once it's finished, "Assemble it again" plays it once more. It's labelled
  "Example Clarity Card" and nothing about it is kept.
- **Thinking habits.** A guess placed in the fact board shows the thinking habit behind it
  ("Thinking habit: Taking it personally"), and Vision lists all eight. The names and meanings
  are read from the app's own list (`TRAPS` in `src/domain/clarity/taxonomy.ts`) by
  `website/src/facts.mjs`, and the build stops if the site names a habit the app doesn't. A habit
  names a way of reading a moment, never a person.
- **The one-minute pause**: sixty ticks around a dial; start, pause and reset are yours.
- **The call** (`voiceCall()`), right after the hero, is the homepage's headline feature: the
  way most people will want to start. The hero names it ("Call and say it out loud, or type
  it", and "See a call", which jumps to it), and the chapter has the larger page-size heading,
  a soft pastel halo behind the call, and its own sign-up ("Try a call free", noting calls are
  in the free plan). An example call about the hero's own message plays when most of its
  screen is in view. Each line's words come up as they're said, the voice's bars move with
  whoever is talking (the guide in teal, you in a brighter teal), a pause hands the turn over.
  Beside it the Clarity Card is there from the start, an outline with an empty slot per row,
  and each row lands as the talk reaches it (the assumption with its thinking habit); when the
  call ends it settles into the white card, its next step left open. Four short lines under it
  (`CALL_AFTER`) say what a call is like: a voice picked by how it sounds, one question at a
  time with a pause handing the turn back, a Clarity Card at the end, and the audio never kept.
  It has no chapter landmark of its own, so it shares the hero's stretch of the story. Its
  clock runs only while it's on screen, the tab is open and motion isn't held; the captions
  move inside a window of fixed size and the replay button's place is kept, so the page never
  changes height under the story, and the browser's scroll anchoring is off for it. Nothing
  plays a sound. With reduced motion, or without scripts, it's the whole call, ended.

## How it's built

There's no framework: the pages are templates in plain JavaScript, built into static files.

```
website/src/facts.mjs       What the site may say, checked against the app (see "Keeping it true")
website/src/layout.mjs      The head (SEO, social tags, structured data), navigation, menu, footer
website/src/components.mjs  Thought Field, the session in the phone, fact demo, perspective selector, Clarity Card, plans, pause, FAQ
website/src/pages/*.mjs     The pages
website/src/content/journal/*.md   The journal's articles (front matter + Markdown)
website/src/styles/          tokens.css, base.css, components.css, session.css
website/src/scripts/         story.js (the homepage's one scroll story), site.js (interactions), thoughts.mjs,
                             field.js and field-gl.js (the Thought Field)
website/scripts/build.mjs    Writes the pages, CSS, scripts, vendored Three.js and GSAP, fonts,
                             sitemap.xml and robots.txt into website/
website/scripts/render.mjs   Renders the journal covers, Open Graph images and icons
website/scripts/review.mjs   Screenshots of the pages for judging the design (website/review/)
website/scripts/sequences.mjs  The eight motion experiences, each at several moments
website/scripts/scroll-review.mjs  The homepage at 0, 12, 20, 30, 40, 52, 64, 75, 85, 89 and 100% of its story; with --chapters, each chapter in order
website/scripts/compress-video.mjs  Shrinks a review recording (Playwright's own ffmpeg, VP9)
website/scripts/serve.mjs    Serves website/ the way Firebase Hosting does (cleanUrls)
website/tests/site.e2e.mjs   Playwright tests at 1440, 1280, 768, 390 and 360 wide
```

```bash
npm run website:build    # after editing anything in website/src
npm run website:render   # after changing the thoughts, a page title, or the mark
npm run website:serve    # preview at http://127.0.0.1:4317
npm run website:test     # build, then the browser tests in your installed Chrome (port 4327)
npm run website:review -- after --sections      # screenshots into website/review/after
npm run website:sequences -- after             # the motion sequences, same folder
```

The built files in `website/` are kept in git, so a deploy needs no build step. Firebase Hosting
skips `src/`, `scripts/`, `tests/` and `review/` (`ignore` in `firebase.json`); `review/` (the
screenshots and recordings) is also ignored by git, so it's never deployed or committed. HTML, CSS and JavaScript are sent
with `Cache-Control: no-cache`, and every page asks for its CSS and scripts with a content hash, so a
deploy shows at once.

The routes are fixed: `/`, `/vision`, `/about`, `/how-it-works`, `/journal`, `/journal/<slug>`,
`/pricing`, `/faq`, `/privacy`, `/terms` and `/contact`, plus an unlisted `404.html`.

## The journal

Articles are Markdown files in `website/src/content/journal/`, published by "Nobody Gets Me", in one
of five categories: Overthinking, Friendships, Dating & Relationships, Communication,
Self-reflection. Each has a title, slug (the file name), category, date, description, three related
slugs and a link to a product page; the build checks them. List a new one in `ARTICLE_ORDER` in
`build.mjs` (the first is featured), then build and render (for its Open Graph image).

Write them like the app talks: no labels for anyone, no diagnosis, no invented research or
statistics, and a plain pointer to help when someone describes being hurt, threatened or controlled.
Use the real publication date.

## Keeping it true

The site says only what the product does today. `website/src/facts.mjs` records what was checked:

- **Pricing** is read from `src/domain/plans/plans.ts` at build time: 3 free Clarity Sessions a month,
  Plus at $5.99 a month or $39.99 a year. The build stops if the app and the site disagree.
- **Plus can't be bought**: no payment provider is connected, so the site shows its prices with
  "isn't available to buy yet" and no buy button. It says "More Clarity Sessions", not
  "unlimited"; the app's own list says unlimited, so settle that before Plus goes on sale.
- **No approved privacy policy, terms or contact address exist.** `/privacy` says the policy is being
  prepared and lists only what the code does; `/terms` says the terms need legal review; `/contact`
  says there's no contact address yet. Replace them once the real documents and address exist.
- **Not claimed**: encryption on the web (saved cards in the browser use plain storage; only phone
  builds encrypt them), screenshot reading (phone builds only, not released), and whether providers
  train on what's sent (unconfirmed until the policy is written).
- **No store badges** until the apps are in the App Store and Google Play.
- **No analytics.** `window.nobodyGetsMe.track()` in `site.js` records a fixed list of event names
  (page view, hero and navigation clicks, the demo starting and finishing, pricing views and clicks,
  journal opens, sign-up starts) on the page only, with the path and never anything a visitor typed
  or chose. Connect it to a provider only after the owner chooses one and the privacy notice says so.

## Publish

1. In the Firebase console → **Hosting**, add two sites, for example `nobodygetsme-site` and
   `nobodygetsme-app`.
2. Point the targets at them (see `.firebaserc.example`):

   ```bash
   firebase target:apply hosting site nobodygetsme-site
   firebase target:apply hosting app nobodygetsme-app
   ```

3. Put the Firebase values in `.env.local` first: the web app's build bakes them in.
4. `npm run website:build`, then `firebase deploy --only hosting` (the app target builds itself).
5. In **Hosting → Add custom domain**, connect `nobodygetsmee.com` and `www.nobodygetsmee.com` to
   the website, and `app.nobodygetsmee.com` to the app. Add the DNS records Firebase shows at your
   domain registrar; Firebase issues the HTTPS certificates itself.
6. In **Authentication → Settings → Authorized domains**, add `app.nobodygetsmee.com`, so Google
   sign-in works on it.

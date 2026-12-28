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

This is every page but the homepage, which is a dithered collage of its own (see "The homepage"
below).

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
  footer sets the wordmark large in the Stage's dark green.
- **Motion**: the Thought Field's own engine for the field, GSAP and ScrollTrigger for the
  sequences, CSS transitions for everything else (160ms buttons, 240ms UI, 280ms the menu,
  500–800ms sections), all eased out with no bounce. Scroll is never hijacked. Reduced motion turns every
  sequence off; every demo still works.

## The homepage: a dithered collage

The homepage (`website/src/pages/home.mjs`, `website/src/styles/zine.css`,
`website/src/scripts/zine.js`) is a lo-fi, risograph-style collage: newsprint paper (`#F5EEE2`)
under a fixed stippled grain, cut-out scraps with ink borders and hard ink shadows, masking tape,
mono stickers and a pink highlighter, over soft blobs of colour dithered through a Bayer matrix
onto low-resolution canvases (drawn once, never moving, thinning out before a section's edge). Its
styles are scoped to `.page-zine`; every other page keeps the app's own theme.

It's about clarity and getting to know how you think, never about a message: no "why didn't they
reply" thoughts, and a test checks the page never says reply, ignore or a label for anyone.

One pixel lotus and one brain tell it, as you scroll:

1. **Hero** ("Get to know *how you think.*"): a dark ink opening, held on screen (sticky, a 520vh
   runway). A large brain made of thousands of small shells (`brain-pieces.js`, plain WebGL2, our
   own shape and shaders) stands beside the words, over a pink pixel lotus. Shells near the pointer
   lift off, turn pale and settle back. With the scroll it turns to face you and crosses to the
   other side ("See it from *another side.*"), grows and comes apart across the screen ("Some days
   it's all *in pieces.*"), then comes back together over the lotus, now open ("Talk it through,
   *piece by piece.*"). It turns once in all (0 to 360°). The lotus is shaded on a scratch canvas,
   dithered into a short palette and outlined in ink, at a whole number of screen pixels per art
   pixel so it stays crisp. Without WebGL, or where it would be
   drawn in software or can't keep up, the drawn brain takes the same path. The navigation is
   light until the ink has gone by (`past-ink` on `html`), and the paper starts at a torn edge.
2. **The call** ("Some thoughts only untangle *out loud.*"): past the hero the brain jumps into the
   page, somersaulting, and grows comic eyes, a mouth, rubber-hose arms with white gloves and legs
   with sneakers. It lands waving on a polaroid of a call: a looping pixel picture drawn at ten
   frames a second like a GIF (the voice's light pulsing, bars moving with whoever talks, Speaker,
   Mute and End), never captions, questions or a card. Three reasons beside it (`CALL_POINTS`):
   faster than typing, no one taking sides, hearing your own patterns. "Calls are in the free plan.
   The audio is never kept."
3. **Sound familiar?** ("Some thoughts never *get finished.*"): five scraps (`FAMILIAR`), each a
   thought, never a person: a foggy head, not being able to pick a way, blunt thoughts, a thought
   left halfway, no words for it. The brain hops to each one and points at it.
4. **Why it matters** ("A thought you haven't finished is *hard to say.*"), on a torn scrap of ink.
5. **The last call to action** ("Finish the thought."), the brain pointing at Start Free.

The brain is one absolutely placed element in `main` (`data-brain-runner`). Every place it goes is
a `data-brain-spot` inside a `data-brain-zone`; it moves to a zone once the zone's top passes 55%
of the screen, in a hop timed by distance, with squash and stretch, and back the same way. The
spot's CSS says how it stands there (`--brain-pose`: rest, point, pointdown or wave;
`--brain-face`; `--brain-scale`), so phones can stand it on a scrap's top edge pointing down. A test
checks it lands on every spot and never covers a card's words or a button. The brain is the
visitor's own mind, never the guide: it has no name, never speaks, and is decoration
(`aria-hidden`, no taps). The call picture is one `role="img"` with a plain label.

The pause control holds the lotus, the brain where it is (it scrolls away with the page) and the
call's picture; let go, the brain hops on to where the page now is. The call's picture only plays
while it's on screen, the tab is open and motion isn't held. With reduced motion, or without
scripts, there's no runway and no scroll words: the lotus is open, a still brain stands above it, and a
still comic brain stands at every spot instead. Nothing plays a sound.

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

With reduced motion the field is still, the closing fields are calm, and nothing moves.

Every page with a field has a pause control in the navigation (WCAG 2.2.2). Its accessible name
is always "Pause motion" and `aria-pressed` says whether motion is held (a screen reader hears
"Pause motion, toggle button, pressed" while it is). A small visible tip, shown on hover and
keyboard focus and hidden from screen readers, reads "Pause motion" or, while held, "Resume
motion"; Escape puts it away. It holds every thought, the particles, every looping animation, and
everything the scroll moves (the homepage's lotus and brain, Vision's stories) where it is; links
and demos keep working. Let go, everything eases on from where it was to where the page now
is. Looping animations also rest while they're off screen. With reduced motion there's nothing to
pause, so it isn't shown. The field reads the page's layout only after a scroll or resize
(and every half second), and once the opening is over and nothing is changing it draws every
other frame.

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
  the next step settles in last, from below), and the whole card resolves to white. It plays in
  about four seconds when the card comes into view. Once it's finished, "Assemble it again" plays it once more. It's labelled
  "Example Clarity Card" and nothing about it is kept.
- **Thinking habits.** A guess placed in the fact board shows the thinking habit behind it
  ("Thinking habit: Taking it personally"), and Vision lists all eight. The names and meanings
  are read from the app's own list (`TRAPS` in `src/domain/clarity/taxonomy.ts`) by
  `website/src/facts.mjs`, and the build stops if the site names a habit the app doesn't. A habit
  names a way of reading a moment, never a person.
- **The one-minute pause**: sixty ticks around a dial; start, pause and reset are yours.
- **Not on any page right now**: the phone session (`session()`), the calls (`heroCall()`,
  `voiceCall()`), the homepage's Thought Field layer (`fieldLayer()`), the one-minute pause
  (`pause()`) and the old homepage's scroll story (`story.js`, `hero.css`, `session.css`) stayed
  in the code when the homepage became a collage. `scroll-review.mjs` and the story moments in
  `sequences.mjs` drive that old story, so they won't run against today's homepage.

## How it's built

There's no framework: the pages are templates in plain JavaScript, built into static files.

```
website/src/facts.mjs       What the site may say, checked against the app (see "Keeping it true")
website/src/layout.mjs      The head (SEO, social tags, structured data), navigation, menu, footer
website/src/components.mjs  Thought Field, the session in the phone, fact demo, perspective selector, Clarity Card, plans, pause, FAQ
website/src/pages/*.mjs     The pages
website/src/content/journal/*.md   The journal's articles (front matter + Markdown)
website/src/styles/          tokens.css, base.css, components.css, hero.css, session.css, zine.css (the homepage)
website/src/scripts/         zine.js (the homepage's lotus, brain and call), brain-pieces.js (the
                             hero's brain in WebGL), site.js (interactions),
                             thoughts.mjs, field.js and field-gl.js (the Thought Field), story.js (unused)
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

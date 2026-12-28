# The website

Two sites, both on Firebase Hosting from `firebase.json`:

| Site | Hosting target | Folder | Address |
| --- | --- | --- | --- |
| Website | `site` | `website/`, built by `npm run website:build` | `nobodygetsmee.com` and `www` |
| Web app | `app` | `dist/`, built for the project being deployed to (`scripts/build-web-for-deploy.mjs`) | `app.nobodygetsmee.com` |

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

The site tells one idea: one small moment sets off a crowd of thoughts, and they gradually become
a clearer picture. The palette and fonts are fixed by the owner's brief; the way they're applied
is what makes the site.

- **One continuous background.** Every page is Obsidian from top to bottom, footer included. No
  section paints a background of its own (no light, Carbon or blue bands); depth comes only from
  the Thought Field's light, particles and lines. A test checks that nothing under `main` paints
  one.
- **One centre line.** Content sits in a 1240px container (60px side padding on desktop, 36px on
  tablets, 22px on phones). Headings are centred and at most 900px wide, supporting text at most
  720px, and every demo and visual is centred under them. There is no split hero.
- **Colours**, exactly, in `website/src/styles/tokens.css`: Obsidian `#11151D`, Carbon `#202734`,
  Cloud `#F2F4F5`, Pure White, Signal Blue `#405BFF`, Voltage Lime `#D9F36A`, Ice `#C7DCEC`,
  Steel `#778391`, Divider `#D5DAE0`, Dark Divider `#343E4B`. Carbon is for solid surfaces (cards,
  bins, plans, questions); they're opaque, so the field passes behind them, never through them.
  Signal Blue is every primary button and every "possible reading"; Voltage Lime marks the few
  things that matter most (a label, a next step, a known fact). Text on Obsidian is white or Ice;
  Steel is only for the faintest, furthest thoughts and borders. The Clarity Card is the one white
  object, and reads in Obsidian on Cloud.
- **Type**: Space Grotesk 600 for headings and the thoughts, Inter for everything else, both
  variable and self-hosted in `website/fonts/` (from `@fontsource-variable`, OFL).
- **The Untangle mark**: one thread in a knot that pulls out into a straight line, the app's own
  icon (`mark()` in `website/src/layout.mjs`, the same path as
  `src/presentation/components/untangle-mark.tsx`). It is the only logo. The favicon and touch
  icons are the app icon itself, the thread in lilac to peach on deep teal (`appIcon()`). The
  footer sets the wordmark large in Signal Blue.
- **Motion**: the Thought Field's own engine for the field, GSAP and ScrollTrigger for the
  sequences, CSS transitions for everything else (160ms buttons, 240ms UI, 280ms the menu,
  500–800ms sections). Scroll is never hijacked. On the homepage one thing is held on screen
  (CSS sticky) while the story plays it: the Clarity Card, while it assembles. Reduced motion
  turns every sequence off; every demo still works.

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

In the hero the thoughts step aside, by the smallest move that keeps them on screen, from the
headline, the copy and the buttons (marked `data-avoid`), and they're always kept whole on
screen. Under 1024px wide, where there's no room beside the words, they're packed from their real
sizes into rows above and below the message, as many to a row as fit, so no prominent thought
covers another; if the band is short, the smaller thoughts are drawn a little smaller first.

Thoughts never cover what you read or use. On the homepage the field measures the page's words
(line by line), controls, cards, the timer and the navigation, and a thought fades out before it
would touch any of them (by 14px), then back once it's clear; the hero's thoughts step aside
first. The Clarity Card, held on screen while it assembles, and its rows are measured live, so a
thought waiting beside a row gives way the moment the row can be seen. The field is drawn behind
the page, and never takes a tap.

On a phone the hero's first screen holds the headline, the message with its thoughts, the
tagline and both buttons (checked at 390 × 844 and 360 × 800): the band of thoughts takes what the
screen has left (never less than 300px), and the longer copy follows the buttons. The opening starts on the first frame anyone sees, so a page opened in a
background tab still plays it. With reduced motion the field is a still composition in the hero,
the closing fields are calm, and nothing moves.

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
Field, the process path, the Clarity Card and the philosophy's statements all read that one value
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
thoughts gather around, and `data-story-mark` the points the process and the statements are
reached.

| Progress | Chapter | The field |
| --- | --- | --- |
| 0–15% | One text. A hundred theories. | A quiet moment, then the thoughts arrive from the edges and from depth, crowd around the message as the camera drifts, and step back to frame the headline (about nine seconds); then they keep drifting. As the hero leaves they step back to the edges and wait there, quieter |
| 0–15%, after the hero | Some things are easier to say than to type. (the call) | Still the hero's stretch: the thoughts wait at the edges, quiet, and keep clear of the call screen and its card |
| 15–30% | One moment. So many possible meanings. | They gather beside the reading they feed; the situation's own three thoughts float just under the tabs and change with the situation; choosing a reading brings its thoughts forward |
| 30–45% | What happened isn't always what you think happened. | The message becomes the demo's own message, the one thing known; the thoughts, every one a guess, line up beyond the assumptions' column |
| 45–65% | Less going in circles. More room to think. | As each stage is reached, one thought steps out of the waiting crowd to rest beside it (beside its number from 1024px, in the gap after it on smaller screens); the path between the stages fills as you go |
| 65–85% | Leave with a clearer picture. | The card is held on screen. 65–68% the thoughts gather beside it, each by the row it will become, and the message comes back into the empty card; 68–71% its outline; 71–74% the situation and the feeling; 74–77% what's known, and the assumption, apart and still floating; 77–80% another perspective and what matters; 80–83% the next step, last, from below; 83–85% it settles into the finished white card. Each row's thoughts go into the card with it |
| 85–92% | You don't have to react right now (the one-minute pause). An AI that helps you think. Not one that thinks for you. | The finished card stays a moment to be read; the thoughts come back out of it and wait at the edges, far back and quiet, while you take the pause and read what the app is (its statements rise in as you reach them) |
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
- **The process.** One path, in segments between the four stages, fills as you read down it; each
  stage lights as you reach it and its small demonstration plays. On the homepage it follows the
  story's progress; where each stage is reached is measured from the page (`data-story-mark`).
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
- **The call** (`voiceCall()`), right after the hero: an example call about the hero's own
  message, played when most of its screen is in view. Each line's words come up as they're
  said, the voice's bars move with whoever is talking (the guide in white, you in lime), a pause
  hands the turn over. Beside it the Clarity Card is there from the start, an outline with an
  empty slot per row, and each row lands as the talk reaches it (the assumption with its thinking
  habit); when the call ends it settles into the white card, its next step left open. Three short
  lines under it say what a call is like. It has no chapter landmark of its own, so the story's bands are
  unchanged. Its clock runs only while it's on screen, the tab is open and motion isn't held;
  the captions move inside a window of fixed size and the replay button's place is kept, so the
  page never changes height under the story, and the browser's scroll anchoring is off for it.
  Nothing plays a sound. With reduced motion, or without scripts, it's the whole call, ended.

## How it's built

There's no framework: the pages are templates in plain JavaScript, built into static files.

```
website/src/facts.mjs       What the site may say, checked against the app (see "Keeping it true")
website/src/layout.mjs      The head (SEO, social tags, structured data), navigation, menu, footer
website/src/components.mjs  Thought Field, fact demo, perspective selector, Clarity Card, process, plans, pause, FAQ
website/src/pages/*.mjs     The pages
website/src/content/journal/*.md   The journal's articles (front matter + Markdown)
website/src/styles/          tokens.css, base.css, components.css
website/src/scripts/         story.js (the homepage's one scroll story), site.js (interactions), thoughts.mjs,
                             field.js and field-gl.js (the Thought Field)
website/scripts/build.mjs    Writes the pages, CSS, scripts, vendored Three.js and GSAP, fonts,
                             sitemap.xml and robots.txt into website/
website/scripts/render.mjs   Renders the journal covers, Open Graph images and icons
website/scripts/review.mjs   Screenshots of the pages for judging the design (website/review/)
website/scripts/sequences.mjs  The eight motion experiences, each at several moments
website/scripts/scroll-review.mjs  The homepage at 0, 15, 30, 45, 65, 75, 85, 89 and 100% of its story; with --chapters, each chapter in order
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

Addresses people type or put in a bio never 404: `redirects` in `firebase.json`'s site target send
`/app` (and anything under it) to the web app, `/signup`, `/sign-up`, `/start`, `/join` and
`/get-started` to its sign-up (`/auth/age`, where Start Free goes), and `/login`, `/log-in`,
`/signin` and `/sign-in` to its log-in. They're 302s, so moving the app to another address later
isn't stuck in anyone's browser cache. `website/scripts/serve.mjs` follows the same redirects, and
the tests check each one.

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

- **Pricing** is read from `src/domain/plans/plans.ts` at build time: the free trial
  (`FREE_TRIAL_SESSIONS`, `FREE_REPLIES_PER_SESSION`, `FREE_CALL_SECONDS`: 2 Clarity Sessions per
  account, once and never renewed, by chat or call; a free chat goes up to 8 replies before its
  card, a free call lasts up to 2 minutes; a session counts as soon as the AI first answers in it),
  and Plus at $5.99 a month or $39.99 a year. The build stops if the app and the site disagree.
  Nothing on the site calls the free sessions monthly.
- **Plus can't be bought**: no payment provider is connected, so the site shows its prices with
  "isn't available to buy yet" and no buy button. It says "More Clarity Sessions", not
  "unlimited"; the app's own list says unlimited, so settle that before Plus goes on sale.
- **The privacy policy and terms are published** (`/privacy`, `/terms`), effective December 27,
  2026 (`legalEffective` in `facts.mjs`). Every claim in them rests on the code and the in-app
  notice (`src/domain/privacy/notice.ts`); when the product changes what it collects, keeps or
  sends, change them with it, and the date. They still want a lawyer's review (US state privacy
  and consumer health data laws, UK GDPR), and they name no governing law or jurisdiction and no
  legal entity yet: the owner decides those.
- **Contact**: `g3034422@gmail.com`, the owner's choice, set once in the app's
  `src/domain/privacy/contact.ts` (the in-app notice reads it too; `contactEmail` in `facts.mjs`), as
  a mailto link on `/contact`, `/privacy` and `/terms` only. There's no form.
- **Deleting an account** has its steps at `/privacy#delete-your-account`, linked from the footer.
  Google Play asks for a web address like this one. Keep the steps the same as the app's.
- **Encryption** is claimed for saved cards and calls on the device (in the browser too, under a
  Web Crypto key that can't be exported, `src/infrastructure/storage/encrypted-storage.web.ts`) and
  for history on every device, end to end (`src/infrastructure/sync/history-keys.ts`). Deploy the
  app and the site together, so the claim is never ahead of the app. Never "100% secure", "fully
  secure" or "completely private".
- **Voice** stays on the device: Cartesia is switched off in the app and the Worker until its data
  terms are confirmed (`CLOUD_VOICE`), and the policy says so. Turning it on means updating the
  policy and the in-app notice, and bumping its version.
- **Not claimed**: screenshot reading and the evening call (phone builds only, not released). On
  training, the site says only what the in-app notice says: Anthropic's commercial terms don't
  allow it to train on what's sent.
- **No store badges** until the apps are in the App Store and Google Play.
- **No analytics.** `window.nobodyGetsMe.track()` in `site.js` records a fixed list of event names
  (page view, hero and navigation clicks, the demo starting and finishing, pricing views and clicks,
  journal opens, sign-up starts) on the page only, with the path and never anything a visitor typed
  or chose. Connect it to a provider only after the owner chooses one and the privacy notice says so.

## Security headers

`firebase.json` sends both sites a Content-Security-Policy and the usual headers beside it, on
everything except Firebase's own pages under `/__/`, which Google sign-in opens. The local servers
and browser tests send the same ones (`scripts/hosting-headers.mjs`), so a page the policy would
break fails there first.

- **Scripts** run only from the site's own address. The web app also allows `apis.google.com`, which
  Firebase loads for Google sign-in. The website's one inline script is allowed by its hash; the
  build stops if another is added, or if it changes.
- **Styles** may be inline, because React Native for Web and the website both write them that way.
- **The web app may reach** only Firebase, its AI Worker and itself. After changing
  `EXPO_PUBLIC_AI_URL` or `EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN`, change `connect-src` or `frame-src`
  too. `npm run check:web-headers` runs before each deploy and stops one that doesn't match.

## Publish

1. In the Firebase console → **Hosting**, add two sites, for example `nobodygetsme-site` and
   `nobodygetsme-app`.
2. Point the targets at them (see `.firebaserc.example`):

   ```bash
   firebase target:apply hosting site nobodygetsme-site
   firebase target:apply hosting app nobodygetsme-app
   ```

3. Put the live Firebase values in `.env.production.local` first: the web app's build bakes them in.
4. `npm run website:build`, then `firebase deploy -P production --only hosting` (the app target builds itself).
   Without `-P production` it goes to the development project (`docs/environments.md`).
5. In **Hosting → Add custom domain**, connect `nobodygetsmee.com` and `www.nobodygetsmee.com` to
   the website, and `app.nobodygetsmee.com` to the app. Add the DNS records Firebase shows at your
   domain registrar; Firebase issues the HTTPS certificates itself.
6. In **Authentication → Settings → Authorized domains**, add `app.nobodygetsmee.com`, so Google
   sign-in works on it.

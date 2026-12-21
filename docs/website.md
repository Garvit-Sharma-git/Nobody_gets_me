# The website

Two sites, both on Firebase Hosting from `firebase.json`:

| Site | Hosting target | Folder | Address |
| --- | --- | --- | --- |
| Landing page | `site` | `website/`: plain HTML, CSS and JavaScript, nothing to build | `nobodygetsmee.com` and `www` |
| Web app | `app` | `dist/`, from `npm run build:web` (run before each deploy) | `app.nobodygetsmee.com` |

The landing page never opens the app itself: its buttons go to the app's sign-up (`/auth/age`)
and log-in (`/auth/log-in`) screens, at the address in the `app-url` meta tag in
`website/index.html`. Someone already signed in who follows one is taken on into the app. While
you preview the page on `localhost`, the links go to the dev server at `http://localhost:8081`.

Under the headline, "Your browser" opens sign-up. The App Store and Google Play badges say "Coming
soon", and tapping one shows a short note that points to the browser instead. Give them their
store links once the apps are published.

## Preview

```bash
python3 -m http.server 4792 --directory website   # the landing page, at localhost:4792
npx expo start --web                              # the web app, at localhost:8081
```

## Publish

1. In the Firebase console → **Hosting**, add two sites, for example `nobodygetsme-site` and
   `nobodygetsme-app`.
2. Point the targets at them (see `.firebaserc.example`):

   ```bash
   firebase target:apply hosting site nobodygetsme-site
   firebase target:apply hosting app nobodygetsme-app
   ```

3. Put the Firebase values in `.env.local` first: the web app's build bakes them in, and without
   them it runs the demo sign-in and demo AI.
4. `firebase deploy --only hosting` builds the web app and publishes both sites.
5. In **Hosting → Add custom domain**, connect `nobodygetsmee.com` and `www.nobodygetsmee.com` to
   the landing site, and `app.nobodygetsmee.com` to the app site. Add the DNS records Firebase
   shows at your domain registrar; Firebase issues the HTTPS certificates itself.
6. In **Authentication → Settings → Authorized domains**, add `app.nobodygetsmee.com`, so Google
   sign-in works on it.

## Caching

The site's page, styles and script are sent with `Cache-Control: no-cache` (in `firebase.json`), so
a deploy shows at once and a browser never mixes a new page with old styles. Images keep a day. The
page also asks for `styles.css?v=…` and `main.js?v=…`; change that tag when a deploy must reach
browsers that cached files before these headers existed.

## Keeping it quiet

The page is minimal on purpose. Below the hero, seven short lines scroll past while a sticky panel
beside them (above them on a phone) shows one gentle, looping figure for each: a message typing, a line drawing of the brain where the alarm (amygdala) lights before
thinking (prefrontal cortex), worries settling into "Know" or "Guessing", a signal crossing the
gap between two neurons, a knot easing into one line, next steps lighting in turn, and a
breathing circle over a slow heartbeat. Soft threads drift behind the hero and part around the cursor or a finger, and the nav is a floating pill of frosted glass. No cards
of explanation, no paragraphs, no FAQ. Headings are Plus Jakarta Sans and text is Inter. The figures are drawn to feel real but soft, for adults: a shaded brain with folded tissue (one drawing in `website/index.html`, used in the hero and in Fig. 02), frosted message bubbles, a textbook-style neuron and a real-looking thread. Nothing has a face or a cartoon look. Animations play only
while their moment is on screen, and reduced motion shows everything still.

## Standing apart

AI companion apps sell a named AI that is always there and remembers your story. This page sells
the opposite, on purpose: one confusing moment made clear, ending in a card, with no persona and
nothing about you on our servers. So it shows rather than claims:

- **"Pick one. Watch it get clear."** Three scripted situations (left on read, a cancelled plan,
  mixed signals) play as a real-looking thread and build an example Clarity Card. It never reads
  what a visitor types.
- **"Rather say it out loud? Call."** A phone on a live call: a ticking timer, a voice wave,
  captions said word by word, the three controls (Speaker, Mute, End), and "Your Clarity Card is
  ready" when it hangs up. The voice is described by how it sounds ("Calm voice"), never named.
  Keep its four promises true to the app: voices picked by sound, a pause ends your turn, it ends
  on a card, and the words stay encrypted on the phone while the audio is never kept.
- **"Not another AI to talk to forever."** Four quiet rows against most AI chat apps. Never name a
  competitor on the page.
- **No borrowed trust.** No ratings, testimonials, user counts or logos until they're real.

## Keeping it true

The landing page states what the app does: the free sessions and prices in
`src/domain/plans/plans.ts`, the privacy promises in `src/domain/privacy/notice.ts`, and the help
lines in `src/domain/safety/helplines.ts`. Change the page when those change. The same tone rules
apply as in the app: warm, calm, no labels, and never anything that plays on insecurity.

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

"Start free" opens sign-up. The App Store and Google Play buttons at the foot of the page say "Coming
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

## Bold, but still kind

The page is colorful and playful where the app is quiet: it has a few seconds to show someone what
this is. It uses the app's own deep teal and pastels, very large Plus Jakarta Sans headings, and
short lines. No walls of text, no FAQ. In order:

- **The hero.** Theories drop in and pile up under "A hundred theories." With a mouse each can be
  picked up and thrown; a tap makes one hop. "Untangle it" pops them all. The physics is
  [matter.js](https://brm.io/matter-js/) 0.20.0 (MIT), kept in `website/matter.min.js` so nothing
  loads from another company. Always step it by the same amount: uneven steps fling everything away.
- **One letter, a hundred theories.** A tall section whose scene stays put while the scroll moves it:
  "k.", then the theories around it, then "1 thing you know, 100 guesses", then the choices. The list
  in `main.js` holds exactly 100, so keep it at 100. It mixes worried, hopeful and boring ones,
  because any could be true. Never add one that insults or labels anybody.
- **The tiles.** The brain, a breath, a screenshot being read, words being encrypted, and next steps
  to try. Each says one true thing about the app.

Everything rests when it's off screen or has settled. With reduced motion the pile is already
there, and the scroll scene stands still, sorted.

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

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

## Keeping it true

The landing page states what the app does: the free sessions and prices in
`src/domain/plans/plans.ts`, the privacy promises in `src/domain/privacy/notice.ts`, and the help
lines in `src/domain/safety/helplines.ts`. Change the page when those change. The same tone rules
apply as in the app: warm, calm, no labels, and never anything that plays on insecurity.

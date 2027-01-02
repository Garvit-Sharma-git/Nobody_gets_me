# The AI Worker

The AI behind a session, on Cloudflare Workers' free plan, so Firebase can stay on its free
Spark plan. A port of the FastAPI server in `server/`.

| Endpoint | What it does |
| --- | --- |
| `POST /reflect` | `converse`, `follow-ups`, `clarify`, `draft` and `understand`, as in `docs/core-app.md`. Checks for crisis words before anything else, keeps each free account to its trial (two sessions, eight replies each, and a ceiling on AI and voice requests), limits requests, and holds every answer to the app's contract and tone rules. |
| `POST /forget` | Deletes what's kept for an account, when the person deletes it. Works at any age. |
| `POST /my-data` | What's kept for an account, for the person's own copy of their data (Settings → Download my data). Works at any age. |
| `POST /speak` | `{ text, voice: { gender, style }, language? }`: one of the guide's lines, spoken by Cartesia, as an MP3 stream. Names and other personal details are taken out first. |
| `POST /listen/ticket` | `{ ticket, expiresIn }`: opens `/listen` once, within 30 seconds. D1 keeps only its SHA-256 (`src/tickets.ts`). |
| `GET /listen` | A WebSocket (`?sample_rate=16000&language=en`) handed straight to Cartesia's streaming speech to text, with the key added. The phone sends 16-bit mono sound and gets Cartesia's `transcript` and `done` messages back. |
| `POST /admin/accounts` | The owner's list of accounts, for the admin page (`src/admin.ts`): each account's email, when it was made and last signed in, its age outcome, whether onboarding is finished, when it asked for Plus, its plan and sessions used, with totals. It only reads. Anyone who isn't an admin gets the same 404 as for an address that doesn't exist. |

All need the person's Firebase ID token as `Authorization: Bearer <token>`, except `/listen`, which
takes only a ticket: `Authorization: Ticket <ticket>` from a phone, or the protocol
`ticket.<ticket>` from a browser. The token's checked
against Google's public keys for Firebase, so checking it needs no Google secret, and `/reflect`
also needs a confirmed email (or Google). All but `/forget` and `/my-data` also need the account's Firestore
record to say the person is 18 or older (`src/age.ts`), read with that same token (for `/listen`, when
its ticket is given); otherwise the
answer is `age_not_confirmed` or `under_age`. Deploy the Firestore rules and the app before a
Worker with this check, so accounts whose age never reached their record can put it there first. The only secrets are the Claude and Cartesia API keys.
The voice endpoints have their own limit: 60 requests a minute and 1,500 a day for each person.

## Support modes

`converse`, `clarify` and `understand` take a `supportMode`: `listen`, `understand`, `decide` or
`wording`, the session's copy of how the person likes to be helped. Anything else is refused as out
of shape; an app from before support modes sends none, which counts as `understand`. The mode's
instruction, word for word as the owner approved (`SUPPORT_MODE_INSTRUCTIONS` in `src/prompts.ts`),
goes into the system prompt on every turn, after the tone and safety rules and before the task,
followed by a reminder that it never outranks them: no labels or diagnoses, no therapy, no
certainty about anyone else's intentions, no agreeing with every assumption, no reliance, the
person decides, and safety first. It's never put in what the person said. Crisis words still stop
everything before the AI is asked, whatever the mode. The tests are in
`__tests__/worker-support-mode-test.ts` at the root.

## Plans

The app's Plus purchases are off (`ENABLE_PLUS_PURCHASES` in the app, `docs/plans.md`). The Worker
keeps enforcing the free trial whatever the app says (`docs/plans.md`): `free_limit_reached`
when the two sessions or the request ceiling are used (with `resetsOn: null`, since the trial
never comes back), and `free_replies_reached` when a free session has had its eight replies.
Apply `migrations/0004_free_trial.sql` before deploying this version. No payment
webhook exists yet; connecting a store (RevenueCat) is described in `docs/plans.md`.

## What it keeps

D1, Cloudflare's SQL database, holds ids, months and numbers only (`migrations/`): each
account's plan and sessions used this month, sessions already counted, request counts, and
listening tickets for up to 30 seconds (an unused one goes when the next is made).
Nothing anyone writes is stored, and logs record only the kind of a problem, never its message.

Every hour (`triggers` in `wrangler.jsonc`, `src/upkeep.ts`) it deletes free-plan counts from past
months, sessions counted over 30 days ago, request counts from minutes and days
that are over, and listening tickets nobody used.
With the optional `FIREBASE_UPKEEP_KEY` secret it also finds accounts whose email was never
confirmed in 30 days, and deletes them only if `UNCONFIRMED_ACCOUNTS` is `delete`. How to turn that
on, step by step, is in `docs/privacy-requests.md`. `npm test` runs it all in Cloudflare's own
runtime, with Google stood in for. Apply the migrations before deploying.

## The admin page

`POST /admin/accounts` answers only an admin: someone signed in whose confirmed email is in the
`ADMIN_EMAILS` secret (one or more, separated by commas). It's a secret, not a setting, so no
address is ever in the code. With none set, nobody is an admin.

Firebase lets only a Google service account list accounts, so the list needs its own key,
`FIREBASE_ADMIN_KEY`, apart from the upkeep's, which can delete. Give it a custom role with only
`firebaseauth.users.get`, `datastore.entities.get` and `datastore.entities.list`: it can read
accounts and their records, and change nothing. Setting it up, step by step, is in
`docs/privacy-requests.md`. A key for another project is never used.

The answer lists at most 2,000 accounts and says when there were more. A failure logs
`admin: accounts failed` with a status or an error's kind, never an address.

## What it logs

Checked against Cloudflare's docs on 2026-12-27. A request that goes well logs nothing.

- Every line goes through `src/log.ts`: a fixed event name, and at most an error's kind, a status, why
  the AI stopped, or which field was out of shape. It has no way to log a token, an id or anyone's
  words, and no other file may use `console`.
- Cloudflare's own line for each request (`invocation_logs`) is off. It holds the request's headers,
  with the person's IP address, and hides only headers whose names look secret. Browsers send a
  WebSocket's token in `Sec-WebSocket-Protocol`, which doesn't.
- Traces, issues, Logpush and preview addresses are off, and the Anthropic library's own logging is
  off whatever `ANTHROPIC_LOG` says.
- Cloudflare deletes Workers Logs by itself, after 7 days at most
  (https://developers.cloudflare.com/workers/observability/logs/workers-logs/). Anyone who can open
  the Cloudflare account can read them until then.
- `wrangler tail`, and the dashboard's live view, show requests as they happen whatever these
  settings say. Don't use them on production.

`npm test` runs the real Worker while every service fails and quotes the person back, and checks that
none of it is logged.

## Errors

`{ "error": { "code", "message" } }`, read by `src/infrastructure/ai/remote-engine.ts`.

| Status | Code | Meaning |
| --- | --- | --- |
| 401 | `not_signed_in` | Missing or invalid Firebase token. |
| 403 | `email_not_confirmed` | The email isn't confirmed yet. |
| 409 | `crisis` | Show the help lines. Comes before any limit. |
| 402 | `free_limit_reached` | No free sessions left; has `limit` and `resetsOn` (null for the trial). |
| 402 | `free_replies_reached` | This free session has had its replies; the app makes the card. Has `limit`. |
| 429 | `slow_down` | Too many requests. |
| 502 | `ai_unavailable` | The AI failed or broke the tone rules twice. Not counted. |
| 503 | `ai_not_configured` | No API key. |
| 502 | `voice_unavailable` | Cartesia failed. The call pauses with Try again. |
| 503 | `voice_off` | `CLOUD_VOICE` isn't "on". |
| 503 | `voice_not_configured` | No `CARTESIA_API_KEY`, or `CARTESIA_VOICES` is out of shape. |
| 503 | `admin_not_set_up` | An admin asked, but there's no `FIREBASE_ADMIN_KEY`. |
| 502 | `admin_unavailable` | Google refused or couldn't be reached while listing the accounts. |

## Deploy (free plan)

There are two Workers, development and production (`docs/environments.md`). A command without
`--env production` is for development; these set up the live one from nothing.

```bash
cd worker
npm install
npx wrangler login                                   # a free Cloudflare account
npx wrangler d1 create nobody-gets-me                # copy the database_id into env.production
npx wrangler d1 migrations apply nobody-gets-me --remote --env production
npx wrangler secret put ANTHROPIC_API_KEY --env production   # paste the Claude key
npx wrangler secret put CARTESIA_API_KEY --env production    # paste the Cartesia key (sk_car_...)
# Run the migrations line again before any deploy that adds one: /forget needs every table.
npm run deploy:production                            # prints the Worker's address
```

Put the printed address in the app's `.env.production.local` as `EXPO_PUBLIC_AI_URL`, set
`EXPO_PUBLIC_USE_REMOTE_AI=1`, and republish the web app. If the app's web address changes, add
it to `ALLOWED_ORIGINS` in `wrangler.jsonc`.

The free plan allows 100,000 requests a day and about 10 ms of computing per request; waiting
for the AI doesn't count toward that. The model is Claude Haiku 4.5 for now, to keep costs low
(`AI_MODEL` in `wrangler.jsonc`). Moving up to Claude Opus 5.5 or Sonnet 5 is a one-line change
there; for those models the Worker also sends the `effort` setting and turns on Anthropic's
server-side refusal fallback, which Haiku 4.5 doesn't take.

## Voice (Cartesia)

Calls and voice typing use Cartesia: `sonic-3.6` speaks, `ink-whisper` listens
(`CARTESIA_TTS_MODEL`, `CARTESIA_STT_MODEL`). `CARTESIA_VOICES` maps each choice in the app's
voice sheet (female or male; calm, warm or clear) to a Cartesia voice id. The defaults are from
Cartesia's library; listen to each in Cartesia's playground and swap any that don't fit.
`/listen` passes the WebSocket straight through, so the Worker spends almost no computing time on
it.

Voice is **off**: `CLOUD_VOICE` in `wrangler.jsonc` must be exactly `"on"` before `/speak`,
`/listen/ticket` or `/listen` do anything, and it's checked before a request's text is read.

### Before voice goes back on

Checked against Cartesia's own pages on 2026-12-27. By default its privacy policy lets it train on
what's sent, states no retention period, and says the service isn't meant for people outside the US.

1. Opt the account out of training at https://play.cartesia.ai/privacy/data-controls. It isn't
   retroactive: it doesn't cover anything sent before.
2. Get zero data retention, which needs an Enterprise plan and is turned on by an organization admin
   (https://docs.cartesia.ai/enterprise/zero-data-retention). Without it, the DPA lets Cartesia keep
   content; only with it does the DPA rule out training. Otherwise, get retention in writing.
3. Confirm the DPA (https://cartesia.ai/legal/dpa) covers the account, and UK use in writing.
4. Put Cartesia back in the privacy notice and on the website, and bump the notice's version.
5. Set `ENABLE_REMOTE_VOICE` in the app and `CLOUD_VOICE` here, then deploy both.

## What Anthropic keeps

Checked on 2026-12-27. The API's commercial terms bar training on what's sent, and include its DPA.
Requests and answers are deleted within 30 days, or kept up to 2 years if flagged by its safety
checks. Zero data retention is by arrangement with its sales team. Each answer's JSON schema is
cached for up to 24 hours; it holds no one's words. Requests carry no account id or email, and
`npm test` checks that.

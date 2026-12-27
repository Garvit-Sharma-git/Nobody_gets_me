# The AI Worker

The AI behind a session, on Cloudflare Workers' free plan, so Firebase can stay on its free
Spark plan. A port of the FastAPI server in `server/`.

| Endpoint | What it does |
| --- | --- |
| `POST /reflect` | `converse`, `follow-ups`, `clarify`, `draft` and `understand`, as in `docs/core-app.md`. Checks for crisis words before anything else, counts three free sessions a month, limits requests, and holds every answer to the app's contract and tone rules. |
| `POST /forget` | Deletes what's kept for an account, when the person deletes it. Works at any age. |
| `POST /my-data` | What's kept for an account, for the person's own copy of their data (Settings → Download my data). Works at any age. |
| `POST /speak` | `{ text, voice: { gender, style }, language? }`: one of the guide's lines, spoken by Cartesia, as an MP3 stream. Emails and phone numbers are removed first. |
| `GET /listen` | A WebSocket (`?sample_rate=16000&language=en`) handed straight to Cartesia's streaming speech to text, with the key added. The phone sends 16-bit mono sound and gets Cartesia's `transcript` and `done` messages back. |

All need the person's Firebase ID token as `Authorization: Bearer <token>`. It's checked
against Google's public keys for Firebase, so checking it needs no Google secret, and `/reflect`
also needs a confirmed email (or Google). All but `/forget` and `/my-data` also need the account's Firestore
record to say the person is 18 or older (`src/age.ts`), read with that same token; otherwise the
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
keeps enforcing the three free sessions a month whatever the app says; its `free_limit_reached`
error carries `resetsOn`, which the app shows as the day the free sessions come back. No payment
webhook exists yet; connecting a store (RevenueCat) is described in `docs/plans.md`.

## What it keeps

D1, Cloudflare's SQL database, holds ids, months and numbers only (`migrations/`): each
account's plan and sessions used this month, sessions already counted, and request counts.
Nothing anyone writes is stored, and logs record only the kind of a problem, never its message.

Every hour (`triggers` in `wrangler.jsonc`, `src/upkeep.ts`) it deletes free-plan counts from past
months, sessions counted over 30 days ago, and request counts from minutes and days that are over.
With the optional `FIREBASE_UPKEEP_KEY` secret it also finds accounts whose email was never
confirmed in 30 days, and deletes them only if `UNCONFIRMED_ACCOUNTS` is `delete`. How to turn that
on, step by step, is in `docs/privacy-requests.md`. `npm test` runs it all in Cloudflare's own
runtime, with Google stood in for. Apply the migrations before deploying.

## Errors

`{ "error": { "code", "message" } }`, read by `src/infrastructure/ai/remote-engine.ts`.

| Status | Code | Meaning |
| --- | --- | --- |
| 401 | `not_signed_in` | Missing or invalid Firebase token. |
| 403 | `email_not_confirmed` | The email isn't confirmed yet. |
| 409 | `crisis` | Show the help lines. Comes before any limit. |
| 402 | `free_limit_reached` | No free sessions left; has `limit` and `resetsOn`. |
| 429 | `slow_down` | Too many requests. |
| 502 | `ai_unavailable` | The AI failed or broke the tone rules twice. Not counted. |
| 503 | `ai_not_configured` | No API key. |
| 502 | `voice_unavailable` | Cartesia failed. The app falls back to the phone's own speech. |
| 503 | `voice_not_configured` | No `CARTESIA_API_KEY`, or `CARTESIA_VOICES` is out of shape. |

## Deploy (free plan)

```bash
cd worker
npm install
npx wrangler login                                   # a free Cloudflare account
npx wrangler d1 create nobody-gets-me                # copy the database_id into wrangler.jsonc
npx wrangler d1 migrations apply nobody-gets-me --remote
npx wrangler secret put ANTHROPIC_API_KEY            # paste the Claude key
npx wrangler secret put CARTESIA_API_KEY             # paste the Cartesia key (sk_car_...)
npx wrangler deploy                                  # prints the Worker's address
```

Put the printed address in the app's `.env.local` as `EXPO_PUBLIC_AI_URL`, set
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
it. Before launch, opt the account out of Cartesia using content for training (or get its
zero-data-retention plan): by default its privacy policy allows training on what's sent.

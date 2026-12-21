# The AI Worker

The AI behind a session, on Cloudflare Workers' free plan, so Firebase can stay on its free
Spark plan. A port of the FastAPI server in `server/`.

| Endpoint | What it does |
| --- | --- |
| `POST /reflect` | `converse`, `follow-ups`, `clarify`, `draft` and `understand`, as in `docs/core-app.md`. Checks for crisis words before anything else, counts three free sessions a month, limits requests, and holds every answer to the app's contract and tone rules. |
| `POST /forget` | Deletes what's kept for an account, when the person deletes it. |

Both need the person's Firebase ID token as `Authorization: Bearer <token>`. It's checked
against Google's public keys for Firebase, so the Worker holds no Google secret, and `/reflect`
also needs a confirmed email (or Google). The only secret is the Claude API key.

## What it keeps

D1, Cloudflare's SQL database, holds ids, months and numbers only (`migrations/`): each
account's plan and sessions used this month, sessions already counted, and request counts.
Nothing anyone writes is stored, and logs record only the kind of a problem, never its message.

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

## Deploy (free plan)

```bash
cd worker
npm install
npx wrangler login                                   # a free Cloudflare account
npx wrangler d1 create nobody-gets-me                # copy the database_id into wrangler.jsonc
npx wrangler d1 migrations apply nobody-gets-me --remote
npx wrangler secret put ANTHROPIC_API_KEY            # paste the Claude key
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

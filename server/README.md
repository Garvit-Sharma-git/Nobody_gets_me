# Backend

The server for Nobody Gets Me: FastAPI, PostgreSQL and Redis. It does four things.

- Answers the app's `reflect` calls, with the AI key kept here. The contract is in
  `docs/core-app.md` and `src/features/reflect/engine/schemas.ts`.
- Checks every message for a crisis before the AI sees it.
- Counts three free sessions a month for each anonymous id.
- Records who has Plus, from RevenueCat's webhook.

It isn't tied to a hosting provider: it needs Python, a Postgres address and a Redis address.

## Run it

```bash
brew install uv postgresql@17 redis   # once
./server/dev.sh
```

The first run creates `server/.env`. Put your Anthropic API key in it as `ANTHROPIC_API_KEY` and
start again; until then `reflect` answers 503. The API is at http://localhost:8000 and its docs at
http://localhost:8000/docs.

| Command | What it does |
| --- | --- |
| `./server/dev.sh` | Starts Postgres, Redis and the server. Ctrl+C stops the server only. |
| `./server/dev.sh test` | Runs the tests. No AI key needed, and nothing leaves the computer. |
| `./server/dev.sh stop` | Stops Postgres and Redis. |

Postgres (port 5433) and Redis (6380) keep their data in `server/.local`, apart from any others on
the computer. With Docker, `docker compose up -d` in this folder replaces them.

## Connect the app

The app calls `reflect` through supabase-js, so the server also answers at
`/functions/v1/reflect`. For one simulator on this computer, ask for a token:

```bash
curl -X POST http://localhost:8000/v1/anonymous
```

Then, in the app's `.env.local`:

```
EXPO_PUBLIC_SUPABASE_URL=http://localhost:8000
EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY=<the token>
EXPO_PUBLIC_USE_REMOTE_AI=1
```

That is for local testing only, because everyone with the build would share one id. Before real
people use it, the app needs to:

1. Ask for its own id on first launch, keep the token in encrypted storage, send it as
   `Authorization: Bearer <token>`, and use the id as its RevenueCat app user id.
2. Open the support screen on the `crisis` error and the plans on `free_limit_reached`. Today any
   error shows the "try again" line.
3. Send a random `sessionId` with `clarify`, so laying a session out again after an edit doesn't
   use up another free session.

## Endpoints

| Endpoint | What it does |
| --- | --- |
| `POST /v1/anonymous` | Returns `{ userId, token }`. |
| `POST /v1/reflect` | `{ action, ...payload }`, as in `docs/core-app.md`. |
| `POST /v1/webhooks/revenuecat` | Plan changes. Needs `REVENUECAT_WEBHOOK_AUTH`. |
| `GET /health` | Whether Postgres and Redis answer. |

Errors look like `{ "error": { "code", "message" } }`.

| Status | Code | Meaning |
| --- | --- | --- |
| 401 | `not_signed_in` | Missing or made-up token. |
| 402 | `free_limit_reached` | No free sessions left; has `limit` and `resetsOn`. |
| 409 | `crisis` | Show the help lines. Comes before any limit. |
| 429 | `slow_down` | Too many requests. |
| 502 | `ai_unavailable` | The AI failed or broke the tone rules twice. Not counted. |
| 503 | `ai_not_configured` | No API key. |

## What it keeps

One table, `users`: a random id, the plan, when RevenueCat last changed it, the current month and
how many sessions were used in it. Redis holds short-lived counters for request limits and which
random session ids were counted. What someone writes is never stored, cached or logged, and errors
are logged without their message. It does go to Anthropic to be read, as the privacy notice says.

## How it behaves

- **Safety.** The patterns are copied from `src/features/reflect/safety.ts`, and a test fails if the
  two differ. The AI can also raise a crisis the patterns miss. For abuse, either one is enough to
  name the concern and leave perspectives out.
- **Tone.** The rules are in `app/prompts.py`. `app/tone.py` then checks each answer for labels and
  verdicts, asks once more, and otherwise sends none.
- **Sessions.** The limit is checked at `follow-ups`, so nobody meets it mid-session, and counted at
  `clarify`. Months are in UTC. A failed answer isn't counted.
- **Plans.** Plus is the RevenueCat entitlement `plus` (`PLUS_ENTITLEMENT`). It ends on
  `EXPIRATION`, not on cancellation.

## Before it goes live

- Try the prompts with the real model on a proper set of situations. The tests here use canned
  answers, so they check the rules around the AI, not how well it writes.
- Set a new `TOKEN_SECRET`, turn `REVENUECAT_ALLOW_SANDBOX` off and serve it over HTTPS.
- Web access logs hold IP addresses. Run uvicorn with `--no-access-log`, and check what the host logs.

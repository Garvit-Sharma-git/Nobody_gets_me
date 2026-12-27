/**
 * The AI behind a Nobody Gets Me session, on Cloudflare Workers:
 * - `POST /reflect`: follow-ups, clarify, draft and understand, as in docs/core-app.md.
 * - `POST /forget`: deletes what's kept for an account, when the person deletes it.
 * - `POST /speak`: one of the guide's lines, spoken by Cartesia, as MP3.
 * - `POST /listen/ticket`: a single-use ticket for opening `/listen`.
 * - `GET /listen`: a WebSocket to Cartesia's speech to text, for calls and voice typing.
 * All need the person's Firebase ID token as `Authorization: Bearer <token>`, except `/listen`,
 * which takes only a ticket. The three voice routes answer 503 unless `CLOUD_VOICE` is "on".
 */
import { DEFAULT_MODEL } from './ai.js';
import { signedIn } from './auth.js';
import { requestSchema } from './contract.js';
import { ApiError, invalidRequest } from './errors.js';
import { Reflect } from './reflect.js';
import { issueTicket, TICKET_SECONDS, useTicket } from './tickets.js';
import { ticketOf } from './tokens.js';
import { forget, limitRequests } from './usage.js';
import { listen, requireVoiceOn, speak, speakSchema, type VoiceEnv } from './voice.js';

type Env = VoiceEnv & {
  DB: D1Database;
  ANTHROPIC_API_KEY?: string;
  FIREBASE_PROJECT_ID: string;
  ALLOWED_ORIGINS: string;
  AI_MODEL?: string;
};

const MAX_BODY_BYTES = 256 * 1024;

/** Lets the web app call from its own address. Phones send no origin, and need none. */
const allowedOrigins = (env: Env) => env.ALLOWED_ORIGINS.split(',').map((item) => item.trim());

function corsHeaders(request: Request, env: Env): Record<string, string> {
  const origin = request.headers.get('origin');
  return origin && allowedOrigins(env).includes(origin)
    ? {
        'access-control-allow-origin': origin,
        'access-control-allow-methods': 'GET, POST, OPTIONS',
        'access-control-allow-headers': 'authorization, content-type',
        'access-control-max-age': '86400',
        vary: 'origin',
      }
    : {};
}

const json = (status: number, body: unknown, headers: Record<string, string>) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json', 'cache-control': 'no-store', ...headers },
  });

async function readBody(request: Request): Promise<unknown> {
  const text = await request.text();
  if (text.length > MAX_BODY_BYTES) {
    throw invalidRequest();
  }
  try {
    return JSON.parse(text);
  } catch {
    throw invalidRequest();
  }
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const cors = corsHeaders(request, env);
    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: cors });
    }
    const path = new URL(request.url).pathname;
    try {
      if (path === '/listen' && request.method === 'GET') {
        // WebSockets skip CORS, so a browser is held to the same pages here. Phones send no origin.
        const origin = request.headers.get('origin');
        if (origin && !allowedOrigins(env).includes(origin)) {
          throw new ApiError(403, 'origin_not_allowed', 'This page can’t listen.');
        }
        requireVoiceOn(env);
        // Signing in and the request limit were checked when the ticket was given.
        await useTicket(env.DB, ticketOf(request));
        return await listen(env, request);
      }
      if (request.method !== 'POST') {
        return json(405, { error: { code: 'method_not_allowed', message: 'Use POST.' } }, cors);
      }
      if (path === '/reflect') {
        const uid = await signedIn(request, env.FIREBASE_PROJECT_ID);
        const parsed = requestSchema.safeParse(await readBody(request));
        if (!parsed.success) {
          // The issue paths only, never the values, which could be what someone wrote.
          console.warn(
            JSON.stringify({
              what: 'reflect: request out of shape',
              paths: parsed.error.issues.map((issue) => issue.path.join('.')),
            }),
          );
          throw invalidRequest();
        }
        const reflect = new Reflect(
          env.DB,
          env.ANTHROPIC_API_KEY ?? '',
          env.AI_MODEL || DEFAULT_MODEL,
        );
        return json(200, await reflect.handle(uid, parsed.data), cors);
      }
      if (path === '/listen/ticket') {
        requireVoiceOn(env);
        const uid = await signedIn(request, env.FIREBASE_PROJECT_ID);
        await limitRequests(env.DB, uid, 'voice');
        const ticket = await issueTicket(env.DB, uid);
        return json(200, { ticket, expiresIn: TICKET_SECONDS }, cors);
      }
      if (path === '/speak') {
        requireVoiceOn(env);
        const uid = await signedIn(request, env.FIREBASE_PROJECT_ID);
        const parsed = speakSchema.safeParse(await readBody(request));
        if (!parsed.success) {
          throw invalidRequest();
        }
        await limitRequests(env.DB, uid, 'voice');
        const spoken = await speak(env, parsed.data);
        Object.entries(cors).forEach(([name, value]) => spoken.headers.set(name, value));
        return spoken;
      }
      if (path === '/forget') {
        await forget(env.DB, await signedIn(request, env.FIREBASE_PROJECT_ID));
        return json(200, { forgotten: true }, cors);
      }
      return json(404, { error: { code: 'not_found', message: 'Nothing here.' } }, cors);
    } catch (error) {
      if (error instanceof ApiError) {
        return json(
          error.status,
          { error: { code: error.code, message: error.publicMessage, ...error.extra } },
          cors,
        );
      }
      console.error(
        JSON.stringify({ what: 'unexpected failure', kind: (error as Error)?.constructor?.name }),
      );
      return json(500, { error: { code: 'internal', message: 'Something went wrong.' } }, cors);
    }
  },
};

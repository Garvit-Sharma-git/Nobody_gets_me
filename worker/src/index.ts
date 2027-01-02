/**
 * The AI behind a Nobody Gets Me session, on Cloudflare Workers:
 * - `POST /reflect`: follow-ups, clarify, draft and understand, as in docs/core-app.md.
 * - `POST /forget`: deletes what's kept for an account, when the person deletes it.
 * - `POST /my-data`: what's kept for an account, for the person's own copy of their data.
 * - `POST /speak`: one of the guide's lines, spoken by Cartesia, as MP3.
 * - `POST /listen/ticket`: a single-use ticket for opening `/listen`.
 * - `GET /listen`: a WebSocket to Cartesia's speech to text, for calls and voice typing.
 * - `POST /admin/accounts`: the owner's list of accounts (admin.ts). Anyone who isn't an admin is
 *   told there's nothing there.
 * All need the person's Firebase ID token as `Authorization: Bearer <token>`, except `/listen`,
 * which takes only a ticket, and all but `/forget` and `/my-data` an account that confirmed being
 * 18 or older (age.ts), checked for `/listen` when its ticket is given. The three voice routes
 * answer 503 unless `CLOUD_VOICE` is "on".
 *
 * Every hour it also deletes what's no longer needed (upkeep.ts).
 */
import { adminAccounts, adminEmails, type AdminEnv } from './admin.js';
import { DEFAULT_MODEL } from './ai.js';
import { forgetAge, requireAdult } from './age.js';
import { signedIn, signedInAdmin, signedInAnyAge } from './auth.js';
import { requestSchema } from './contract.js';
import { ApiError, invalidRequest } from './errors.js';
import { kindOf, report } from './log.js';
import { Reflect, stopForCrisis } from './reflect.js';
import { issueTicket, TICKET_SECONDS, useTicket } from './tickets.js';
import { ticketOf, tokenOf } from './tokens.js';
import { upkeep } from './upkeep.js';
import { forget, held, isPlus, limitRequests, useFreeVoice } from './usage.js';
import { listen, requireVoiceOn, speak, speakSchema, type VoiceEnv } from './voice.js';

type Env = VoiceEnv &
  AdminEnv & {
    DB: D1Database;
    ANTHROPIC_API_KEY?: string;
    FIREBASE_PROJECT_ID: string;
    ALLOWED_ORIGINS: string;
    AI_MODEL?: string;
    /** "delete" to delete accounts whose email was never confirmed; anything else only counts them. */
    UNCONFIRMED_ACCOUNTS?: string;
    /** A Google service account's key, as JSON, that may only list and delete accounts. */
    FIREBASE_UPKEEP_KEY?: string;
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
  async scheduled(_controller: ScheduledController, env: Env): Promise<void> {
    await upkeep(env);
  },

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
        // Signing in, the request limit and a free account's voice ceiling were checked when the
        // ticket was given.
        await useTicket(env.DB, ticketOf(request));
        return await listen(env, request);
      }
      if (request.method !== 'POST') {
        return json(405, { error: { code: 'method_not_allowed', message: 'Use POST.' } }, cors);
      }
      if (path === '/reflect') {
        const uid = await signedInAnyAge(request, env.FIREBASE_PROJECT_ID);
        const parsed = requestSchema.safeParse(await readBody(request));
        if (!parsed.success) {
          // The issue paths only, never the values, which could be what someone wrote.
          report('reflect: request out of shape', {
            paths: parsed.error.issues.map((issue) => issue.path.join('.')),
          });
          throw invalidRequest();
        }
        // Crisis words come first, so help is never held back by the age check.
        stopForCrisis(parsed.data);
        await requireAdult(uid, tokenOf(request) ?? '', env.FIREBASE_PROJECT_ID);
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
        if (!(await isPlus(env.DB, uid))) {
          await useFreeVoice(env.DB, uid);
        }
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
        if (!(await isPlus(env.DB, uid))) {
          await useFreeVoice(env.DB, uid);
        }
        const spoken = await speak(env, parsed.data);
        Object.entries(cors).forEach(([name, value]) => spoken.headers.set(name, value));
        return spoken;
      }
      if (path === '/my-data') {
        // At any age, as deleting is: it's the person's own.
        const uid = await signedInAnyAge(request, env.FIREBASE_PROJECT_ID);
        await limitRequests(env.DB, uid);
        return json(200, await held(env.DB, uid), cors);
      }
      if (path === '/forget') {
        const uid = await signedInAnyAge(request, env.FIREBASE_PROJECT_ID);
        await forget(env.DB, uid);
        forgetAge(uid);
        return json(200, { forgotten: true }, cors);
      }
      if (path === '/admin/accounts' && request.method === 'POST') {
        // Whoever isn't an admin gets the same answer as for an address that doesn't exist.
        const admin = await signedInAdmin(request, env.FIREBASE_PROJECT_ID, adminEmails(env));
        if (admin) {
          await limitRequests(env.DB, admin);
          return json(200, await adminAccounts(env), cors);
        }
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
      report('unexpected failure', { kind: kindOf(error) });
      return json(500, { error: { code: 'internal', message: 'Something went wrong.' } }, cors);
    }
  },
};

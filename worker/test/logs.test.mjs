/**
 * What the Worker logs, from the real Worker running in Cloudflare's own runtime (Miniflare) while
 * every service it uses fails and quotes the person back. Whatever goes wrong, no token, id,
 * address or word of theirs may reach the logs. Nothing leaves the computer.
 * Run with `npm test` in worker/.
 */
import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import { after, before, beforeEach, test } from 'node:test';
import { fileURLToPath } from 'node:url';

import { build } from 'esbuild';
import { exportJWK, generateKeyPair, SignJWT } from 'jose';
import { convertV4MiniflareOptions, Miniflare, Response } from 'miniflare';

const here = (path) => fileURLToPath(new URL(`../${path}`, import.meta.url));
const PROJECT = 'test-project';
const PAGE = 'https://app.example.com';
const UID = 'uid-canary-7731';
const EMAIL = 'canary@private.example';
const IP = '203.0.113.77';
const WORDS = 'Canary words: Riya left me on read since Tuesday';
const KEYS = { ANTHROPIC_API_KEY: 'sk-ant-canary', CARTESIA_API_KEY: 'sk_car_canary' };

let mf;
let db;
let token;
let jwk;
let logs = [];
/** How Anthropic answers next. */
let ai;

const refusal = (status) =>
  Response.json(
    { type: 'error', error: { type: 'invalid_request_error', message: `Bad: ${WORDS} ${EMAIL}` } },
    { status, headers: { 'x-should-retry': 'false' } },
  );
const message = (text, stopReason = 'end_turn') =>
  Response.json({
    id: 'msg_1',
    type: 'message',
    role: 'assistant',
    model: 'claude-haiku-4-5',
    content: [{ type: 'text', text }],
    stop_reason: stopReason,
    stop_sequence: null,
    usage: { input_tokens: 1, output_tokens: 1 },
  });

function outside(request) {
  switch (new URL(request.url).hostname) {
    case 'www.googleapis.com':
      return Response.json({ keys: [jwk] });
    case 'firestore.googleapis.com':
      // The account's record, for a Worker that checks the age outcome there.
      return Response.json({
        fields: { adultConfirmedAt: { stringValue: '2026-12-01T10:00:00.000Z' } },
      });
    case 'api.anthropic.com':
      return ai();
    default:
      return new Response(`Refused: ${WORDS}`, { status: 418 });
  }
}

const post = (path, body, bearer = token) =>
  mf.dispatchFetch(`https://worker.example${path}?note=${encodeURIComponent(WORDS)}`, {
    method: 'POST',
    headers: { authorization: `Bearer ${bearer}`, 'cf-connecting-ip': IP, origin: PAGE },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  });
const talk = () => post('/reflect', { action: 'converse', turns: [{ from: 'you', text: WORDS }] });

/** Every line logged since the test began, once the runtime has handed them over. */
async function logged() {
  await new Promise((resolve) => setTimeout(resolve, 200));
  return logs.map((line) => JSON.parse(line.message));
}

/** Fails if anything about the person, or a key, is in what was logged. */
async function holdsNothingPrivate() {
  await logged();
  const everything = JSON.stringify(logs);
  const secrets = [token, token.split('.')[1], UID, EMAIL, IP, 'Canary', 'Riya'];
  for (const secret of [...secrets, ...Object.values(KEYS)]) {
    assert.ok(!everything.includes(secret), `the logs hold ${secret.slice(0, 20)}`);
  }
}

before(async () => {
  const keys = await generateKeyPair('RS256');
  jwk = { ...(await exportJWK(keys.publicKey)), kid: 'k1', alg: 'RS256', use: 'sig' };
  token = await new SignJWT({ email: EMAIL, email_verified: true })
    .setProtectedHeader({ alg: 'RS256', kid: 'k1' })
    .setIssuer(`https://securetoken.google.com/${PROJECT}`)
    .setAudience(PROJECT)
    .setSubject(UID)
    .setIssuedAt()
    .setExpirationTime('1h')
    .sign(keys.privateKey);
  const { outputFiles } = await build({
    entryPoints: [here('src/index.ts')],
    bundle: true,
    format: 'esm',
    platform: 'node',
    conditions: ['workerd', 'worker'],
    target: 'es2022',
    write: false,
    logLevel: 'error',
    // As Wrangler builds it, so error kinds keep their names.
    keepNames: true,
  });
  const voices = { calm: 'a', warm: 'b', clear: 'c' };
  mf = new Miniflare(
    convertV4MiniflareOptions({
      modules: true,
      script: outputFiles[0].text,
      compatibilityDate: '2026-12-01',
      compatibilityFlags: ['nodejs_compat'],
      d1Databases: ['DB'],
      bindings: {
        ...KEYS,
        FIREBASE_PROJECT_ID: PROJECT,
        ALLOWED_ORIGINS: PAGE,
        CLOUD_VOICE: 'on',
        CARTESIA_VOICES: JSON.stringify({ female: voices, male: voices }),
        // The worst case: someone turned the AI library's own logging all the way up.
        ANTHROPIC_LOG: 'debug',
      },
      outboundService: outside,
      handleStructuredLogs: (line) => logs.push(line),
    }),
  );
  db = await mf.getD1Database('DB');
  for (const file of (await readdir(here('migrations'))).sort()) {
    const sql = (await readFile(here(`migrations/${file}`), 'utf8')).replace(/^\s*--.*$/gm, '');
    for (const statement of sql.split(';').filter((part) => part.trim())) {
      await db.prepare(statement).run();
    }
  }
});
after(() => mf?.dispose());
beforeEach(async () => {
  logs = [];
  await db.prepare('DELETE FROM request_counts').run();
});

test('when a talk goes well, nothing is logged at all', async () => {
  ai = () => message(JSON.stringify({ safety: 'none', reply: 'I hear you.', offer_card: false }));
  assert.equal((await talk()).status, 200);
  assert.deepEqual(await logged(), []);
});

test('an AI error that quotes the person logs only its kind and status', async () => {
  ai = () => refusal(400);
  assert.equal((await talk()).status, 502);
  assert.deepEqual(await logged(), [
    { what: 'AI request failed', kind: 'BadRequestError', status: 400 },
  ]);
  await holdsNothingPrivate();
});

test('an AI answer that can’t be read, or was cut short, logs only that', async () => {
  ai = () => message(`${WORDS} {{{`);
  assert.equal((await talk()).status, 502);
  const answer = JSON.stringify({ safety: 'none', reply: WORDS, offer_card: false });
  ai = () => message(answer, 'max_tokens');
  assert.equal((await talk()).status, 502);
  assert.deepEqual(
    (await logged()).map(({ what }) => what),
    ['AI answer unusable', 'AI stopped early'],
  );
  await holdsNothingPrivate();
});

test('a request out of shape logs where, never what was there', async () => {
  const wrong = await post('/reflect', {
    action: 'converse',
    turns: [{ from: WORDS, text: WORDS }],
    supportMode: WORDS,
    [WORDS]: EMAIL,
  });
  assert.equal(wrong.status, 400);
  assert.deepEqual(await logged(), [
    { what: 'reflect: request out of shape', paths: ['turns.0.from', 'supportMode'] },
  ]);
  assert.equal((await post('/reflect', `{"${WORDS}`)).status, 400);
  await holdsNothingPrivate();
});

test('a voice service that quotes the line back, and a browser’s token, stay out', async () => {
  const line = { text: WORDS, voice: { gender: 'female', style: 'calm' } };
  assert.equal((await post('/speak', line)).status, 502);
  assert.deepEqual(await logged(), [{ what: 'speak: cartesia refused', status: 418 }]);
  await mf.dispatchFetch('https://worker.example/listen?sample_rate=16000', {
    headers: {
      upgrade: 'websocket',
      origin: PAGE,
      'cf-connecting-ip': IP,
      'sec-websocket-protocol': `nobody-gets-me, auth.${token}`,
    },
  });
  await holdsNothingPrivate();
});

test('a token that isn’t valid isn’t logged either', async () => {
  assert.equal((await post('/reflect', {}, `${token}x`)).status, 401);
  assert.deepEqual(await logged(), []);
});

test('a database failure logs only its kind', async () => {
  await db.prepare('ALTER TABLE request_counts RENAME TO away').run();
  try {
    assert.equal((await talk()).status, 500);
  } finally {
    await db.prepare('ALTER TABLE away RENAME TO request_counts').run();
  }
  assert.deepEqual(await logged(), [{ what: 'unexpected failure', kind: 'Error' }]);
  await holdsNothingPrivate();
});

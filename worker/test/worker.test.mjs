/**
 * The whole Worker, bundled and run in Cloudflare's own runtime (Miniflare) with a real local D1.
 * Google's keys, Anthropic and Cartesia are stand-ins, so nothing leaves the computer.
 * Run with `npm test` in worker/.
 */
import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import { after, before, beforeEach, test } from 'node:test';
import { fileURLToPath } from 'node:url';

import { build } from 'esbuild';
import { exportJWK, generateKeyPair, SignJWT } from 'jose';
import { convertV4MiniflareOptions, Miniflare, Response, WebSocketPair } from 'miniflare';

const here = (path) => fileURLToPath(new URL(`../${path}`, import.meta.url));
const PROJECT = 'test-project';
const PAGE = 'https://app.example.com';
const VOICES = { calm: 'a', warm: 'b', clear: 'c' };

let on;
let off;
let keys;
let jwk;
let sent = [];

async function outside(request) {
  const url = new URL(request.url);
  if (url.hostname === 'www.googleapis.com') {
    return Response.json({ keys: [jwk] });
  }
  if (url.hostname === 'firestore.googleapis.com') {
    // The account's own record, for someone who confirmed they're 18 or older.
    return Response.json({
      fields: { adultConfirmedAt: { stringValue: '2026-01-01T00:00:00.000Z' } },
    });
  }
  const seen = { host: url.hostname, path: url.pathname, headers: [...request.headers].join('\n') };
  sent.push(seen);
  if (url.hostname === 'api.anthropic.com') {
    seen.body = await request.text();
    const answer = {
      safety: 'none',
      reply: 'That sounds like a lot with [Person 1].',
      offer_card: false,
    };
    return Response.json({
      id: 'msg_1',
      type: 'message',
      role: 'assistant',
      model: 'claude-haiku-4-5',
      content: [{ type: 'text', text: JSON.stringify(answer) }],
      stop_reason: 'end_turn',
      stop_sequence: null,
      usage: { input_tokens: 1, output_tokens: 1 },
    });
  }
  if (url.pathname === '/stt/websocket') {
    const { 0: client, 1: server } = new WebSocketPair();
    server.accept();
    server.addEventListener('message', () => server.send('{"type":"done"}'));
    return new Response(null, { status: 101, webSocket: client });
  }
  seen.body = await request.text();
  return new Response('mp3');
}

async function start(voice) {
  const { outputFiles } = await build({
    entryPoints: [here('src/index.ts')],
    bundle: true,
    format: 'esm',
    platform: 'node',
    conditions: ['workerd', 'worker'],
    target: 'es2022',
    write: false,
    logLevel: 'error',
  });
  const mf = new Miniflare(
    convertV4MiniflareOptions({
      modules: true,
      script: outputFiles[0].text,
      compatibilityDate: '2026-12-01',
      compatibilityFlags: ['nodejs_compat'],
      d1Databases: ['DB'],
      bindings: {
        FIREBASE_PROJECT_ID: PROJECT,
        ALLOWED_ORIGINS: PAGE,
        ANTHROPIC_API_KEY: 'test-anthropic',
        CARTESIA_API_KEY: 'test-cartesia',
        CARTESIA_VOICES: JSON.stringify({ female: VOICES, male: VOICES }),
        ...(voice && { CLOUD_VOICE: voice }),
      },
      outboundService: outside,
    }),
  );
  const db = await mf.getD1Database('DB');
  for (const file of (await readdir(here('migrations'))).sort()) {
    const sql = (await readFile(here(`migrations/${file}`), 'utf8')).replace(/^\s*--.*$/gm, '');
    for (const statement of sql.split(';').filter((part) => part.trim())) {
      await db.prepare(statement).run();
    }
  }
  return { mf, db };
}

const idToken = (uid, claims = {}) =>
  new SignJWT({ email: `${uid}@private.example`, email_verified: true, ...claims })
    .setProtectedHeader({ alg: 'RS256', kid: 'k1' })
    .setIssuer(`https://securetoken.google.com/${PROJECT}`)
    .setAudience(PROJECT)
    .setSubject(uid)
    .setIssuedAt()
    .setExpirationTime('1h')
    .sign(keys.privateKey);

const post = (worker, path, token, body = {}) =>
  worker.mf.dispatchFetch(`https://worker.example${path}`, {
    method: 'POST',
    headers: { ...(token && { authorization: `Bearer ${token}` }) },
    body: JSON.stringify(body),
  });
const open = (worker, headers) =>
  worker.mf.dispatchFetch('https://worker.example/listen?sample_rate=16000&language=en', {
    headers: { upgrade: 'websocket', ...headers },
  });
const ticketFor = async (uid) => {
  const response = await post(on, '/listen/ticket', await idToken(uid));
  assert.equal(response.status, 200);
  return (await response.json()).ticket;
};
const codeOf = async (response) => (await response.json()).error.code;
const toCartesia = () => sent.filter(({ host }) => host === 'api.cartesia.ai');

before(async () => {
  keys = await generateKeyPair('RS256');
  jwk = { ...(await exportJWK(keys.publicKey)), kid: 'k1', alg: 'RS256', use: 'sig' };
  [on, off] = await Promise.all([start('on'), start()]);
});
after(() => Promise.all([on?.mf.dispose(), off?.mf.dispose()]));
beforeEach(() => {
  sent = [];
});

test('a ticket opens listening once, from a phone and from a browser', async () => {
  const phone = { authorization: `Ticket ${await ticketFor('phone')}` };
  const first = await open(on, phone);
  assert.equal(first.status, 101);
  first.webSocket.accept();
  const done = new Promise((resolve) => first.webSocket.addEventListener('message', resolve));
  first.webSocket.send('close');
  assert.equal((await done).data, '{"type":"done"}');
  first.webSocket.close();
  const again = await open(on, phone);
  assert.equal(again.status, 401);

  const browser = {
    origin: PAGE,
    'sec-websocket-protocol': `nobody-gets-me, ticket.${await ticketFor('browser')}`,
  };
  const page = await open(on, browser);
  assert.equal(page.status, 101);
  assert.equal(page.headers.get('sec-websocket-protocol'), 'nobody-gets-me');
  page.webSocket.accept();
  page.webSocket.close();
  assert.equal((await open(on, browser)).status, 401);
  assert.equal(toCartesia().length, 2);
});

test('many sockets racing with one ticket: exactly one gets in', async () => {
  const authorization = `Ticket ${await ticketFor('racer')}`;
  const all = await Promise.all(Array.from({ length: 8 }, () => open(on, { authorization })));
  assert.equal(all.filter(({ status }) => status === 101).length, 1);
  assert.equal(all.filter(({ status }) => status === 401).length, 7);
  all.forEach(({ webSocket }) => {
    webSocket?.accept();
    webSocket?.close();
  });
});

test('the account’s own token never opens a WebSocket', async () => {
  const token = await idToken('old-app');
  for (const headers of [
    { authorization: `Bearer ${token}` },
    { authorization: `Ticket ${token}` },
    { origin: PAGE, 'sec-websocket-protocol': `nobody-gets-me, auth.${token}` },
    {},
  ]) {
    assert.equal((await open(on, headers)).status, 401);
  }
  assert.equal(toCartesia().length, 0);
});

test('an expired ticket is refused, and used up', async () => {
  const ticket = await ticketFor('slow');
  await on.db.prepare("UPDATE listen_tickets SET expires_at = 1 WHERE uid = 'slow'").run();
  assert.equal((await open(on, { authorization: `Ticket ${ticket}` })).status, 401);
  const left = await on.db.prepare("SELECT * FROM listen_tickets WHERE uid = 'slow'").all();
  assert.equal(left.results.length, 0);
});

test('only a signed-in person with a confirmed email gets a ticket, and D1 keeps only its hash', async () => {
  assert.equal((await post(on, '/listen/ticket')).status, 401);
  const unconfirmed = await idToken('new', { email_verified: false });
  assert.equal(await codeOf(await post(on, '/listen/ticket', unconfirmed)), 'email_not_confirmed');
  const ticket = await ticketFor('hashed');
  const { results } = await on.db.prepare('SELECT * FROM listen_tickets').all();
  assert.ok(results.length > 0);
  assert.ok(!JSON.stringify(results).includes(ticket));
});

test('another site can’t use a ticket, and deleting the account removes it', async () => {
  const ticket = await ticketFor('leaver');
  const elsewhere = await open(on, {
    origin: 'https://elsewhere.example',
    'sec-websocket-protocol': `nobody-gets-me, ticket.${ticket}`,
  });
  assert.equal(elsewhere.status, 403);
  assert.equal((await post(on, '/forget', await idToken('leaver'))).status, 200);
  assert.equal((await open(on, { authorization: `Ticket ${ticket}` })).status, 401);
});

test('with voice off, or never set, nothing at all reaches Cartesia', async () => {
  const token = await idToken('talker');
  const line = { text: 'Hello.', voice: { gender: 'female', style: 'calm' } };
  for (const response of [
    await post(off, '/speak', token, line),
    await post(off, '/listen/ticket', token),
    await open(off, { authorization: 'Ticket anything' }),
  ]) {
    assert.equal(response.status, 503);
    assert.equal(await codeOf(response), 'voice_off');
  }
  assert.equal(toCartesia().length, 0);
  // The stand-in does hear it when voice is on, so the check above means something.
  assert.equal((await post(on, '/speak', token, line)).status, 200);
  assert.equal(toCartesia().length, 1);
});

test('Anthropic gets the words with contact details removed, and nothing about who wrote them', async () => {
  const token = await idToken('person-123');
  const response = await post(on, '/reflect', token, {
    action: 'converse',
    turns: [
      {
        from: 'you',
        text: 'Riya: call (415) 555-0134\nShe posts as @riya_k, see https://instagram.com/riya_k or riya@mail.example',
      },
      { from: 'guide', text: 'You mentioned riya@mail.example.' },
      { from: 'you', text: 'Yes.' },
    ],
  });
  assert.equal(response.status, 200, await response.clone().text());
  const [request] = sent.filter(({ host }) => host === 'api.anthropic.com');
  assert.match(request.body, /call \[number\]/);
  const everything = `${request.headers}\n${request.body}`;
  assert.doesNotMatch(everything, /riya|555|person-123|private\.example/i);
  assert.ok(!everything.includes(token));
});

test('an app that hides nothing still sends Anthropic no names, and gets its names back', async () => {
  const response = await post(on, '/reflect', await idToken('older-app'), {
    action: 'converse',
    turns: [
      {
        from: 'you',
        text: 'My roommate Kaitlyn told Dev. She lives at 12 Oak Street, Austin, TX 78704.',
      },
      { from: 'guide', text: 'What did Kaitlyn say?' },
      { from: 'you', text: 'kaitlyn said nothing' },
    ],
  });
  assert.equal(response.status, 200, await response.clone().text());
  const [request] = sent.filter(({ host }) => host === 'api.anthropic.com');
  assert.match(
    request.body,
    /My roommate \[Person 1\] told \[Person 2\]\. She lives at \[address\]\./,
  );
  assert.match(request.body, /What did \[Person 1\] say/);
  assert.doesNotMatch(request.body, /kaitlyn|oak street|78704/i);
  assert.equal((await response.json()).reply, 'That sounds like a lot with Kaitlyn.');
});

test('stand-ins from the phone go through untouched, for the phone to put the names back', async () => {
  const response = await post(on, '/reflect', await idToken('new-app'), {
    action: 'converse',
    turns: [{ from: 'you', text: '[Person 1] ignored me. I’m at [address].' }],
  });
  const [request] = sent.filter(({ host }) => host === 'api.anthropic.com');
  assert.match(request.body, /\[Person 1\] ignored me\. I’m at \[address\]\./);
  assert.equal((await response.json()).reply, 'That sounds like a lot with [Person 1].');
});

test('the voice never hears a name', async () => {
  const line = { text: 'What did Kaitlyn say?', voice: { gender: 'female', style: 'calm' } };
  assert.equal((await post(on, '/speak', await idToken('caller'), line)).status, 200);
  assert.match(toCartesia()[0].body, /What did someone say\?/);
});

/**
 * The owner's list of accounts, in the real Worker running in Cloudflare's own runtime (Miniflare)
 * with a real D1. Google is stood in for, so nothing leaves the computer.
 * Run with `npm test` in worker/.
 */
import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import { after, before, beforeEach, test } from 'node:test';
import { fileURLToPath } from 'node:url';

import { build } from 'esbuild';
import { exportJWK, exportPKCS8, generateKeyPair, jwtVerify, SignJWT } from 'jose';
import { convertV4MiniflareOptions, Miniflare, Response } from 'miniflare';

const here = (path) => fileURLToPath(new URL(`../${path}`, import.meta.url));
const PROJECT = 'test-project';
const DAY = 86_400_000;
const OWNER = 'owner@private.example';
const NOW = Date.now();

let script;
let userKeys;
let jwk;
let serviceKeys;
let secret;
let logs = [];
/** What Google was asked, by host and path. */
let asked;
/** Answers a host with this status instead. */
let failing;
let accounts;
let records;

const record = (uid, fields) => ({
  name: `projects/${PROJECT}/databases/(default)/documents/users/${uid}`,
  fields: Object.fromEntries(
    Object.entries(fields).map(([key, value]) => [key, { stringValue: value }]),
  ),
});

async function google(request) {
  const url = new URL(request.url);
  if (url.hostname === 'www.googleapis.com') {
    return Response.json({ keys: [jwk] });
  }
  if (url.hostname === 'oauth2.googleapis.com') {
    const form = new URLSearchParams(await request.text());
    await jwtVerify(form.get('assertion'), serviceKeys.publicKey, {
      issuer: 'admin@test-project.iam.gserviceaccount.com',
      audience: 'https://oauth2.googleapis.com/token',
    });
    return Response.json({ access_token: 'google-token' });
  }
  asked.push(`${request.method} ${url.hostname}${url.pathname}`);
  assert.equal(request.headers.get('authorization'), 'Bearer google-token');
  if (failing[url.hostname]) {
    return Response.json({ error: { message: `No: ${OWNER}` } }, { status: failing[url.hostname] });
  }
  if (url.hostname === 'identitytoolkit.googleapis.com') {
    const from = Number(url.searchParams.get('nextPageToken') ?? 0);
    const size = Number(url.searchParams.get('maxResults'));
    return Response.json({
      users: accounts.slice(from, from + size),
      ...(from + size < accounts.length ? { nextPageToken: String(from + size) } : {}),
    });
  }
  assert.equal(url.hostname, 'firestore.googleapis.com');
  assert.deepEqual(url.searchParams.getAll('mask.fieldPaths'), [
    'adultConfirmedAt',
    'ageBlockedAt',
    'onboardingCompletedAt',
    'plusRequestedAt',
  ]);
  return Response.json({ documents: records });
}

async function start(bindings) {
  const mf = new Miniflare(
    convertV4MiniflareOptions({
      modules: true,
      script,
      compatibilityDate: '2026-12-01',
      compatibilityFlags: ['nodejs_compat'],
      d1Databases: ['DB'],
      bindings: { FIREBASE_PROJECT_ID: PROJECT, ALLOWED_ORIGINS: '', ...bindings },
      outboundService: google,
      handleStructuredLogs: (line) => logs.push(line.message),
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
    .sign(userKeys.privateKey);

const list = (worker, token, method = 'POST') =>
  worker.mf.dispatchFetch('https://worker.example/admin/accounts', {
    method,
    headers: { ...(token && { authorization: `Bearer ${token}` }) },
    ...(method === 'POST' && { body: '{}' }),
  });
const codeOf = async (response) => (await response.json()).error.code;

let set;
let unset;
let keyless;

before(async () => {
  userKeys = await generateKeyPair('RS256');
  jwk = { ...(await exportJWK(userKeys.publicKey)), kid: 'k1', alg: 'RS256', use: 'sig' };
  serviceKeys = await generateKeyPair('RS256', { extractable: true });
  secret = JSON.stringify({
    project_id: PROJECT,
    client_email: 'admin@test-project.iam.gserviceaccount.com',
    private_key: await exportPKCS8(serviceKeys.privateKey),
  });
  const { outputFiles } = await build({
    entryPoints: [here('src/index.ts')],
    bundle: true,
    format: 'esm',
    platform: 'node',
    conditions: ['workerd', 'worker'],
    target: 'es2022',
    write: false,
    logLevel: 'error',
    keepNames: true,
  });
  script = outputFiles[0].text;
  [set, unset, keyless] = await Promise.all([
    start({
      ADMIN_EMAILS: ` Owner@Private.Example , second@private.example`,
      FIREBASE_ADMIN_KEY: secret,
    }),
    start({ FIREBASE_ADMIN_KEY: secret }),
    start({ ADMIN_EMAILS: OWNER }),
  ]);
});
after(() => Promise.all([set, unset, keyless].map((worker) => worker?.mf.dispose())));

beforeEach(async () => {
  logs = [];
  asked = [];
  failing = {};
  accounts = [
    {
      localId: 'quiet',
      email: 'quiet@private.example',
      emailVerified: false,
      createdAt: String(NOW - 40 * DAY),
      lastLoginAt: String(NOW - 40 * DAY),
      providerUserInfo: [{ providerId: 'password' }],
    },
    {
      localId: 'today',
      email: 'today@private.example',
      emailVerified: true,
      createdAt: String(NOW - 10 * DAY),
      lastLoginAt: String(NOW - 9 * DAY),
      lastRefreshAt: new Date(NOW - 3_600_000).toISOString(),
      providerUserInfo: [{ providerId: 'google.com' }],
    },
    {
      localId: 'week',
      email: 'week@private.example',
      emailVerified: true,
      createdAt: String(NOW - 20 * DAY),
      lastLoginAt: String(NOW - 3 * DAY),
      providerUserInfo: [{ providerId: 'password' }],
    },
  ];
  records = [
    record('today', {
      adultConfirmedAt: '2026-12-29T06:00:00.000Z',
      onboardingCompletedAt: '2026-12-29T06:05:00.000Z',
      plusRequestedAt: '2026-12-30T10:00:00.000Z',
    }),
    record('week', { ageBlockedAt: '2026-12-20T06:00:00.000Z' }),
  ];
  await set.db.prepare('DELETE FROM usage').run();
  await set.db.prepare('DELETE FROM request_counts').run();
});

test('everyone but an admin is told there is nothing there', async () => {
  const strangers = [
    [set, undefined],
    [set, 'not-a-token'],
    [set, await idToken('someone')],
    // The right address, never confirmed: anyone can type an email into sign-up.
    [set, await idToken('owner', { email_verified: false })],
    // No admin named, so nobody is one.
    [unset, await idToken('owner')],
  ];
  for (const [worker, token] of strangers) {
    const response = await list(worker, token);
    assert.equal(response.status, 404);
    assert.equal(await codeOf(response), 'not_found');
  }
  // As for any other address: the Worker takes only POST.
  assert.equal((await list(set, await idToken('owner'), 'GET')).status, 405);
  assert.deepEqual(asked, [], 'Google is never asked for a stranger');
});

test('an admin gets every account, with totals', async () => {
  await set.db
    .prepare(
      "INSERT INTO usage (uid, plan, month, trial_used) VALUES ('today', 'plus', '2026-12', 2), ('week', 'free', '2026-12', 1)",
    )
    .run();
  const response = await list(set, await idToken('owner'));
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('cache-control'), 'no-store');
  const body = await response.json();

  assert.equal(body.complete, true);
  assert.deepEqual(body.totals, {
    accounts: 3,
    active: { day: 1, week: 2, month: 2 },
    onboarded: 1,
    plusRequests: 1,
    subscribers: 1,
  });
  assert.deepEqual(
    body.accounts.map((account) => account.email),
    ['today@private.example', 'week@private.example', 'quiet@private.example'],
    'the most recently active first',
  );
  const [today, week, quiet] = body.accounts;
  assert.deepEqual(today, {
    email: 'today@private.example',
    emailConfirmed: true,
    signInWith: ['google.com'],
    disabled: false,
    createdAt: new Date(NOW - 10 * DAY).toISOString(),
    lastSignInAt: new Date(NOW - 9 * DAY).toISOString(),
    lastActiveAt: new Date(NOW - 3_600_000).toISOString(),
    age: 'adult',
    onboarded: true,
    plusRequestedAt: '2026-12-30T10:00:00.000Z',
    plan: 'plus',
    sessionsUsed: 2,
  });
  assert.equal(week.age, 'under-18');
  assert.equal(week.plan, 'free');
  assert.equal(week.sessionsUsed, 1);
  assert.equal(quiet.age, 'not-answered');
  assert.equal(quiet.emailConfirmed, false);
  assert.equal(quiet.sessionsUsed, 0);
  assert.ok(!JSON.stringify(body).includes('localId'), 'no account ids leave the Worker');
  assert.ok(
    asked.every((call) => call.startsWith('GET ')),
    'it only reads',
  );
});

test('a second admin, and an address typed in another case, both count', async () => {
  assert.equal((await list(set, await idToken('second'))).status, 200);
  assert.equal(
    (await list(set, await idToken('owner', { email: 'OWNER@private.example' }))).status,
    200,
  );
});

test('more accounts than one page are all listed', async () => {
  accounts = Array.from({ length: 1200 }, (_, index) => ({
    localId: `u${index}`,
    email: `u${index}@private.example`,
    createdAt: String(NOW - DAY),
  }));
  const body = await (await list(set, await idToken('owner'))).json();
  assert.equal(body.totals.accounts, 1200);
  assert.equal(body.complete, true);
});

test('without its key, only an admin learns it is not set up', async () => {
  const response = await list(keyless, await idToken('owner'));
  assert.equal(response.status, 503);
  assert.equal(await codeOf(response), 'admin_not_set_up');
  assert.equal((await list(keyless, await idToken('someone'))).status, 404);
});

test('when Google refuses, the answer and the log name nobody', async () => {
  failing = { 'identitytoolkit.googleapis.com': 403 };
  const response = await list(set, await idToken('owner'));
  assert.equal(response.status, 502);
  const text = await response.text();
  assert.equal(JSON.parse(text).error.code, 'admin_unavailable');
  assert.ok(!text.includes('private.example'));
  await new Promise((resolve) => setTimeout(resolve, 150));
  const line = logs.find((entry) => entry.includes('admin: accounts failed'));
  assert.ok(line, 'the failure is logged');
  assert.ok(line.includes('403'));
  assert.ok(!logs.join('\n').includes('private.example'), 'no address reaches the logs');
});

test('a key for another project is never used', async () => {
  const other = await start({
    ADMIN_EMAILS: OWNER,
    FIREBASE_ADMIN_KEY: JSON.stringify({ ...JSON.parse(secret), project_id: 'another-project' }),
  });
  try {
    assert.equal((await list(other, await idToken('owner'))).status, 502);
    assert.deepEqual(asked, []);
  } finally {
    await other.mf.dispose();
  }
});

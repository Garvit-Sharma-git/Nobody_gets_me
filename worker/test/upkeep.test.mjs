/**
 * The hourly upkeep, in the real Worker running in Cloudflare's own runtime (Miniflare) with a real
 * D1. Google is stood in for, and checks the signature it's sent. Nothing leaves the computer.
 * Run with `npm test` in worker/.
 */
import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import { after, before, beforeEach, test } from 'node:test';
import { fileURLToPath } from 'node:url';

import { build } from 'esbuild';
import { exportPKCS8, generateKeyPair, jwtVerify } from 'jose';
import { convertV4MiniflareOptions, Miniflare, Response } from 'miniflare';

const here = (path) => fileURLToPath(new URL(`../${path}`, import.meta.url));
const PROJECT = 'test-project';
const DAY = 86_400_000;
const EMAIL = 'canary@private.example';

let script;
let keys;
let secret;
let mf;
let db;
let logs = [];
/** The accounts Firebase holds, and what happened to them, in order. */
let accounts;
let calls;
/** Answers with this status instead, by the last part of the address. */
let failing;

const old = (localId, changes = {}) => ({
  localId,
  email: EMAIL,
  emailVerified: false,
  createdAt: String(Date.now() - 40 * DAY),
  lastLoginAt: String(Date.now() - 40 * DAY),
  providerUserInfo: [{ providerId: 'password', email: EMAIL }],
  ...changes,
});

async function google(request) {
  const url = new URL(request.url);
  if (url.hostname === 'oauth2.googleapis.com') {
    const form = new URLSearchParams(await request.text());
    const { payload } = await jwtVerify(form.get('assertion'), keys.publicKey, {
      issuer: 'upkeep@test-project.iam.gserviceaccount.com',
      audience: 'https://oauth2.googleapis.com/token',
    });
    assert.ok(!payload.scope.includes('cloud-platform'), 'asks for no more than it needs');
    return Response.json({ access_token: 'google-token' });
  }
  assert.equal(request.headers.get('authorization'), 'Bearer google-token');
  const action = url.pathname.split(':').at(-1);
  calls.push(action);
  if (failing[action]) {
    return Response.json({ error: { message: `No: ${EMAIL}` } }, { status: failing[action] });
  }
  if (action === 'batchGet') {
    const from = Number(url.searchParams.get('nextPageToken') ?? 0);
    const size = Number(url.searchParams.get('maxResults'));
    const more = from + size < accounts.length;
    return Response.json({
      users: accounts.slice(from, from + size),
      ...(more ? { nextPageToken: String(from + size) } : {}),
    });
  }
  const body = await request.json();
  if (action === 'commit') {
    calls.push(...body.writes.map((write) => write.delete.split('/').slice(-2).join('/')));
    return Response.json({});
  }
  assert.equal(action, 'batchDelete');
  assert.equal(body.force, true);
  accounts = accounts.filter((account) => !body.localIds.includes(account.localId));
  return Response.json({});
}

async function start(bindings) {
  await mf?.dispose();
  mf = new Miniflare(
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
  db = await mf.getD1Database('DB');
  for (const file of (await readdir(here('migrations'))).sort()) {
    const sql = (await readFile(here(`migrations/${file}`), 'utf8')).replace(/^\s*--.*$/gm, '');
    for (const statement of sql.split(';').filter((part) => part.trim())) {
      await db.prepare(statement).run();
    }
  }
}

async function hour() {
  const worker = await mf.getWorker();
  await worker.scheduled({ cron: '17 * * * *' });
  await new Promise((resolve) => setTimeout(resolve, 150));
}

const left = () => accounts.map((account) => account.localId);

before(async () => {
  keys = await generateKeyPair('RS256', { extractable: true });
  secret = JSON.stringify({
    project_id: PROJECT,
    client_email: 'upkeep@test-project.iam.gserviceaccount.com',
    private_key: await exportPKCS8(keys.privateKey),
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
});
after(() => mf?.dispose());
beforeEach(() => {
  accounts = [];
  calls = [];
  failing = {};
  logs = [];
});

test('only accounts abandoned for 30 days are deleted, each record before its account', async () => {
  await start({ FIREBASE_UPKEEP_KEY: secret, UNCONFIRMED_ACCOUNTS: 'delete' });
  const recently = Date.now() - 29 * DAY;
  accounts = [
    old('abandoned-1'),
    old('confirmed', { emailVerified: true }),
    old('google', { providerUserInfo: [{ providerId: 'google.com' }] }),
    old('both', { providerUserInfo: [{ providerId: 'password' }, { providerId: 'google.com' }] }),
    old('new', { createdAt: String(recently), lastLoginAt: String(recently) }),
    old('came-back', { lastLoginAt: String(recently) }),
    old('still-open', { lastRefreshAt: new Date(recently).toISOString() }),
    old('disabled', { disabled: true }),
    old('phone', { phoneNumber: '+15550100' }),
    old('no-date', { createdAt: undefined }),
    old('odd-date', { lastRefreshAt: 'soon' }),
    old('no-provider', { providerUserInfo: [] }),
    old('abandoned-2', { lastLoginAt: undefined }),
  ];
  const kept = left().filter((id) => !id.startsWith('abandoned'));
  await hour();
  assert.deepEqual(left(), kept);
  assert.deepEqual(calls, [
    'batchGet',
    'commit',
    'users/abandoned-1',
    'users/abandoned-2',
    'batchDelete',
  ]);
  assert.deepEqual(
    logs.map((line) => JSON.parse(line)),
    [{ what: 'upkeep: accounts deleted', count: 2 }],
  );
});

test('until it’s switched to "delete", it only counts', async () => {
  await start({ FIREBASE_UPKEEP_KEY: secret, UNCONFIRMED_ACCOUNTS: 'count' });
  accounts = [old('a'), old('b')];
  await hour();
  assert.deepEqual(left(), ['a', 'b']);
  assert.deepEqual(calls, ['batchGet']);
  assert.match(logs.join(), /accounts to delete","count":2/);
});

test('without a key, or with another project’s, Google is never asked', async () => {
  await start({ UNCONFIRMED_ACCOUNTS: 'delete' });
  await hour();
  const other = JSON.stringify({ ...JSON.parse(secret), project_id: 'production' });
  await start({ FIREBASE_UPKEEP_KEY: other, UNCONFIRMED_ACCOUNTS: 'delete' });
  await hour();
  assert.deepEqual(calls, []);
});

test('each run carries on from the last, and starts over at the end', async () => {
  await start({ FIREBASE_UPKEEP_KEY: secret, UNCONFIRMED_ACCOUNTS: 'count' });
  accounts = Array.from({ length: 450 }, (_, n) => old(`a${n}`));
  for (let run = 0; run < 4; run += 1) {
    await hour();
  }
  assert.deepEqual(
    logs.map((line) => JSON.parse(line).count),
    [200, 200, 50, 200],
  );
});

test('a failure deletes no account, says nothing private, and is tried again', async () => {
  await start({ FIREBASE_UPKEEP_KEY: secret, UNCONFIRMED_ACCOUNTS: 'delete' });
  accounts = [old('uid-canary')];
  failing = { commit: 503 };
  await hour();
  assert.deepEqual(left(), ['uid-canary']);
  assert.match(logs.join(), /accounts failed.*"status":503/);
  assert.ok(!/canary/.test(logs.join()));
  failing = {};
  await hour();
  assert.deepEqual(left(), []);
});

test('a place in the list that’s no longer good starts again from the beginning', async () => {
  await start({ FIREBASE_UPKEEP_KEY: secret, UNCONFIRMED_ACCOUNTS: 'delete' });
  await db.prepare("INSERT INTO upkeep (job, next) VALUES ('unconfirmed', 'gone')").run();
  accounts = [old('a')];
  failing = { batchGet: 400 };
  await hour();
  failing = {};
  await hour();
  assert.deepEqual(left(), []);
});

test('counts that no longer decide anything go; Plus and anything current stay', async () => {
  await start({});
  const now = Date.now();
  const month = new Date(now).toISOString().slice(0, 7);
  const put = (sql, ...values) =>
    db
      .prepare(sql)
      .bind(...values)
      .run();
  await put("INSERT INTO usage VALUES ('past', 'free', '2025-12', 3)");
  await put("INSERT INTO usage VALUES ('plus', 'plus', '2025-12', 9)");
  await put("INSERT INTO usage VALUES ('now', 'free', ?1, 3)", month);
  await put("INSERT INTO counted_sessions VALUES ('p', 'old', 1, ?1)", now - 31 * DAY);
  await put("INSERT INTO counted_sessions VALUES ('p', 'recent', 1, ?1)", now - 29 * DAY);
  const minute = Math.floor(now / 60_000);
  const day = Math.floor(now / DAY);
  // Minutes from now on, in case one passes while this runs.
  for (const bucket of [`m${minute - 5}`, `m${minute + 5}`, `d${day - 1}`, `d${day + 1}`]) {
    await put("INSERT INTO request_counts VALUES ('p', ?1, 1)", bucket);
    await put("INSERT INTO request_counts VALUES ('p', ?1, 1)", `v${bucket}`);
  }
  await put("INSERT INTO listen_tickets VALUES ('unused', 'p', ?1)", now - 1);
  await put("INSERT INTO listen_tickets VALUES ('fresh', 'p', ?1)", now + 60_000);
  await hour();
  const all = async (sql) => (await db.prepare(sql).raw()).flat();
  assert.deepEqual(await all('SELECT uid FROM usage ORDER BY uid'), ['now', 'plus']);
  assert.deepEqual(await all('SELECT session_id FROM counted_sessions'), ['recent']);
  assert.deepEqual(await all('SELECT hash FROM listen_tickets'), ['fresh']);
  assert.deepEqual(await all('SELECT bucket FROM request_counts ORDER BY bucket'), [
    `d${day + 1}`,
    `m${minute + 5}`,
    `vd${day + 1}`,
    `vm${minute + 5}`,
  ]);
});

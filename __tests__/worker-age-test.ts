import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';

/**
 * The AI Worker's own age check, and what /forget deletes, through its real entry point: the
 * token check and Firestore are stood in for, and the database is SQLite, as D1 is, with the real
 * migrations.
 */
jest.mock(
  'jose',
  () => ({
    createRemoteJWKSet: () => 'keys',
    // A test token is the claims themselves.
    jwtVerify: async (token: string) => ({ payload: JSON.parse(atob(token)) }),
  }),
  { virtual: true },
);
const mockAsk = jest.fn();
jest.mock('../worker/src/ai', () => ({
  ask: (...args: unknown[]) => mockAsk(...args),
  DEFAULT_MODEL: 'test',
}));

// Required rather than imported: the Worker's own types, such as D1's, aren't the app's.
const worker = (
  jest.requireActual('../worker/src/index') as {
    default: { fetch: (request: Request, env: object) => Promise<Response> };
  }
).default;

const migrations = join(__dirname, '..', 'worker', 'migrations');
let sqlite: DatabaseSync;

/** The parts of D1 the Worker uses, over SQLite. */
function d1() {
  const prepare = (sql: string) => {
    let values: (string | number)[] = [];
    const statement = {
      bind: (...next: (string | number)[]) => {
        const bound = prepare(sql);
        bound.with(next);
        return bound;
      },
      with: (next: (string | number)[]) => {
        values = next;
      },
      all: () => ({ results: sqlite.prepare(sql).all(...values) }),
      first: async () => sqlite.prepare(sql).get(...values) ?? null,
      run: async () => sqlite.prepare(sql).run(...values),
    };
    return statement;
  };
  return {
    prepare,
    batch: async (statements: { all: () => unknown }[]) => statements.map((each) => each.all()),
  };
}

const env = () => ({
  DB: d1(),
  FIREBASE_PROJECT_ID: 'demo',
  ALLOWED_ORIGINS: 'http://localhost:8081',
  ANTHROPIC_API_KEY: 'test',
  // The voice may be switched off on its own; here it's on, so only the age decides.
  CLOUD_VOICE: 'on',
});

const tokenFor = (uid: string) => btoa(JSON.stringify({ sub: uid, email_verified: true }));

async function call(path: string, uid: string, body: object = {}) {
  const response = await worker.fetch(
    new Request(`https://ai.example${path}`, {
      method: 'POST',
      headers: { authorization: `Bearer ${tokenFor(uid)}` },
      body: JSON.stringify(body),
    }),
    env(),
  );
  const answer = (await response.json()) as { error?: { code: string } };
  return { status: response.status, code: answer.error?.code, answer };
}

const talk = (text = 'My friend hasn’t replied.') => ({
  action: 'converse',
  turns: [{ from: 'you', text }],
});
const line = { text: 'Hello.', voice: { gender: 'female', style: 'calm' } };

const mockFetch = jest.fn();
const realFetch = globalThis.fetch;
/** What Firestore says about the caller's record. */
const record = (fields: Record<string, string> | null) =>
  mockFetch.mockImplementation(async () =>
    fields
      ? Response.json({
          fields: Object.fromEntries(
            Object.entries(fields).map(([key, stringValue]) => [key, { stringValue }]),
          ),
        })
      : new Response('{}', { status: 404 }),
  );

const rows = (table: string, uid: string) =>
  sqlite.prepare(`SELECT COUNT(*) AS n FROM ${table} WHERE uid = ?`).get(uid)!.n;

let person = 0;
let uid: string;
beforeEach(() => {
  uid = `person-${(person += 1)}`;
  sqlite = new DatabaseSync(':memory:');
  readdirSync(migrations)
    .sort()
    .forEach((file) => sqlite.exec(readFileSync(join(migrations, file), 'utf8')));
  mockFetch.mockReset();
  mockAsk
    .mockReset()
    .mockResolvedValue({ safety: 'none', reply: 'I hear you.', offer_card: false });
  globalThis.fetch = mockFetch as typeof fetch;
  jest.spyOn(console, 'warn').mockImplementation(() => {});
});
afterEach(() => {
  globalThis.fetch = realFetch;
  jest.restoreAllMocks();
});

describe('the age check on the server', () => {
  test('an account that confirmed being 18 or older is answered, and read once', async () => {
    record({ adultConfirmedAt: '2026-01-01T00:00:00.000Z' });
    expect((await call('/reflect', uid, talk())).status).toBe(200);
    expect((await call('/reflect', uid, talk())).status).toBe(200);
    expect(mockFetch).toHaveBeenCalledTimes(1);
    const [url, options] = mockFetch.mock.calls[0];
    expect(url).toContain(`/projects/demo/databases/(default)/documents/users/${uid}?`);
    // The person's own token, so the Firestore rules decide what can be read.
    expect(options.headers.authorization).toBe(`Bearer ${tokenFor(uid)}`);
  });

  test.each([
    ['no record', null, 'age_not_confirmed'],
    ['a record with no outcome', { supportMode: 'listen' }, 'age_not_confirmed'],
    ['an under-18 outcome', { ageBlockedAt: '2026-12-27T00:00:00.000Z' }, 'under_age'],
  ])('%s gets no AI and no voice, whatever the browser says', async (_what, fields, code) => {
    record(fields);
    expect(await call('/reflect', uid, talk())).toMatchObject({ status: 403, code });
    expect(await call('/speak', uid, line)).toMatchObject({ status: 403, code });
    expect(mockAsk).not.toHaveBeenCalled();
    expect(rows('request_counts', uid)).toBe(0);
  });

  test('a no is never remembered, so confirming works straight away', async () => {
    record(null);
    expect((await call('/reflect', uid, talk())).status).toBe(403);
    record({ adultConfirmedAt: '2026-12-27T00:00:00.000Z' });
    expect((await call('/reflect', uid, talk())).status).toBe(200);
  });

  test('if the record can’t be read, nobody gets through', async () => {
    mockFetch.mockRejectedValueOnce(new Error('down'));
    expect(await call('/reflect', uid, talk())).toMatchObject({ status: 503, code: 'age_unknown' });
    mockFetch.mockResolvedValueOnce(new Response('{}', { status: 500 }));
    expect(await call('/reflect', uid, talk())).toMatchObject({ status: 503, code: 'age_unknown' });
    expect(mockAsk).not.toHaveBeenCalled();
  });

  test('crisis words are answered with help first, whatever the age', async () => {
    record({ ageBlockedAt: '2026-12-27T00:00:00.000Z' });
    expect(await call('/reflect', uid, talk('I want to die'))).toMatchObject({ code: 'crisis' });
    expect(mockFetch).not.toHaveBeenCalled();
  });
});

describe('a copy of what’s kept', () => {
  test('is only the caller’s own, at any age', async () => {
    const add = (sql: string) => sqlite.prepare(sql).run();
    for (const [owner, used] of [
      [uid, 2],
      ['someone-else', 3],
    ]) {
      add(
        `INSERT INTO usage (uid, plan, month, used) VALUES ('${owner}', 'free', '2026-12', ${used})`,
      );
      add(`INSERT INTO counted_sessions VALUES ('${owner}', 's-${owner}', ${used}, 0)`);
    }
    record({ ageBlockedAt: '2026-12-27T00:00:00.000Z' });
    const { status, answer } = await call('/my-data', uid);
    expect(status).toBe(200);
    expect(answer).toEqual({
      plan: 'free',
      month: '2026-12',
      sessionsUsed: 2,
      countedSessions: [{ at: '1970-01-01T00:00:00.000Z', readings: 2 }],
      // Asking for the copy is itself counted.
      requests: expect.arrayContaining([
        { period: 'minute', count: 1 },
        { period: 'day', count: 1 },
      ]),
      // The free trial's counts are in the copy too.
      trial: { sessionsUsed: 0, aiRequests: 0, voiceRequests: 0, sessions: [] },
    });
  });

  test('is empty for an account with nothing kept', async () => {
    expect((await call('/my-data', uid)).answer).toMatchObject({
      plan: 'free',
      month: null,
      sessionsUsed: 0,
      countedSessions: [],
    });
  });
});

describe('forgetting an account', () => {
  test('deletes every row it has, in every table with accounts in it, and nobody else’s', async () => {
    const tables = sqlite
      .prepare("SELECT name FROM sqlite_master WHERE type = 'table'")
      .all()
      .map((row) => String(row.name))
      .filter((name) =>
        sqlite
          .prepare(`PRAGMA table_info(${name})`)
          .all()
          .some((column) => column.name === 'uid'),
      );
    expect(tables).toEqual(expect.arrayContaining(['usage', 'counted_sessions', 'request_counts']));
    for (const table of tables) {
      const columns = sqlite.prepare(`PRAGMA table_info(${table})`).all();
      for (const owner of [uid, 'someone-else']) {
        const needed = columns.filter((column) => column.notnull || column.pk);
        const values = needed.map((column) =>
          column.name === 'uid'
            ? owner
            : column.name === 'plan'
              ? 'free'
              : column.type === 'INTEGER'
                ? 1
                : `${owner}-${column.name}`,
        );
        sqlite
          .prepare(
            `INSERT INTO ${table} (${needed.map((column) => column.name).join(', ')}) VALUES (${needed.map(() => '?').join(', ')})`,
          )
          .run(...values);
      }
    }
    expect(await call('/forget', uid)).toMatchObject({ status: 200, answer: { forgotten: true } });
    for (const table of tables) {
      expect([table, rows(table, uid), rows(table, 'someone-else')]).toEqual([table, 0, 1]);
    }
    // Asking again is harmless, as a retry does.
    expect((await call('/forget', uid)).status).toBe(200);
  });

  test('works for an account that’s under 18, and forgets a remembered yes', async () => {
    record({ adultConfirmedAt: '2026-01-01T00:00:00.000Z' });
    expect((await call('/reflect', uid, talk())).status).toBe(200);
    expect((await call('/forget', uid)).status).toBe(200);
    record(null);
    expect(await call('/reflect', uid, talk())).toMatchObject({ code: 'age_not_confirmed' });
    record({ ageBlockedAt: '2026-12-27T00:00:00.000Z' });
    expect((await call('/forget', uid)).status).toBe(200);
  });
});

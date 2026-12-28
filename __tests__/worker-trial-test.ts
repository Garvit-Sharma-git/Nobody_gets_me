/**
 * The AI Worker's free trial, against a real SQLite database built from the Worker's own
 * migrations (D1 is SQLite), so the counting SQL itself is what's tested. The AI is a stand-in,
 * so nothing leaves the computer.
 */
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';

const mockAsk = jest.fn();
jest.mock('../worker/src/ai', () => ({
  ask: (...args: unknown[]) => mockAsk(...args),
  DEFAULT_MODEL: 'test-model',
}));

/**
 * The Worker's modules, loaded without typed imports, because their own types (D1, the Cloudflare
 * runtime) are checked by the Worker's typecheck, not the app's.
 */
type Db = unknown;
const usage = jest.requireActual<{
  FREE_REPLIES_PER_SESSION: number;
  FREE_AI_REQUESTS: number;
  FREE_VOICE_REQUESTS: number;
  trialTurn: (db: Db, uid: string, sessionId: string, kind: 'reply' | 'card') => Promise<boolean>;
  giveBackTrial: (db: Db, uid: string, sessionId: string) => Promise<void>;
  useFreeRequest: (db: Db, uid: string) => Promise<void>;
  useFreeVoice: (db: Db, uid: string) => Promise<void>;
  isPlus: (db: Db, uid: string) => Promise<boolean>;
  forget: (db: Db, uid: string) => Promise<void>;
  expireCounts: (db: Db, now?: number) => Promise<void>;
}>('../worker/src/usage');

type ReflectHandler = { handle: (uid: string, request: unknown) => Promise<unknown> };
const { Reflect } = jest.requireActual<{
  Reflect: new (db: unknown, apiKey: string, model: string) => ReflectHandler;
}>('../worker/src/reflect');

/** Just enough of Cloudflare D1's API, over SQLite, for the Worker's statements. */
function d1(sqlite: DatabaseSync) {
  const statement = (sql: string, args: unknown[] = []) => ({
    bind: (...values: unknown[]) => statement(sql, values),
    first: async () => (sqlite.prepare(sql).get(...(args as never[])) as unknown) ?? null,
    run: async () => {
      sqlite.prepare(sql).run(...(args as never[]));
      return { success: true };
    },
    all: async () => ({ results: sqlite.prepare(sql).all(...(args as never[])) }),
  });
  return {
    prepare: (sql: string) => statement(sql),
    batch: async (statements: ReturnType<typeof statement>[]) =>
      Promise.all(statements.map((each) => each.all())),
  };
}

function freshDatabase() {
  const sqlite = new DatabaseSync(':memory:');
  const folder = join(__dirname, '../worker/migrations');
  for (const file of readdirSync(folder).sort()) {
    sqlite.exec(readFileSync(join(folder, file), 'utf8'));
  }
  return { sqlite, db: d1(sqlite) as Db };
}

const codeOf = async (promise: Promise<unknown>) => {
  try {
    await promise;
    return 'ok';
  } catch (error) {
    return (error as { code?: string }).code ?? String(error);
  }
};

const A = '00000000-0000-4000-8000-00000000000a';
const B = '00000000-0000-4000-8000-00000000000b';
const C = '00000000-0000-4000-8000-00000000000c';

describe('the free trial', () => {
  test('is two sessions, once, and the limit gives no date to come back', async () => {
    const { db } = freshDatabase();
    expect(await usage.trialTurn(db, 'u1', A, 'reply')).toBe(true);
    expect(await usage.trialTurn(db, 'u1', B, 'reply')).toBe(true);
    try {
      await usage.trialTurn(db, 'u1', C, 'reply');
      throw new Error('a third session started');
    } catch (error) {
      expect(error).toMatchObject({ code: 'free_limit_reached', extra: { resetsOn: null } });
    }
    // Another account has its own trial.
    expect(await usage.trialTurn(db, 'u2', C, 'reply')).toBe(true);
  });

  test('gives each free session eight replies, then its card', async () => {
    const { db } = freshDatabase();
    for (let reply = 1; reply <= usage.FREE_REPLIES_PER_SESSION; reply += 1) {
      expect(await codeOf(usage.trialTurn(db, 'u1', A, 'reply'))).toBe('ok');
    }
    expect(await codeOf(usage.trialTurn(db, 'u1', A, 'reply'))).toBe('free_replies_reached');
    // The card for that session is still made, and doesn't take another session.
    expect(await usage.trialTurn(db, 'u1', A, 'card')).toBe(false);
    expect(await usage.trialTurn(db, 'u1', B, 'reply')).toBe(true);
  });

  test('gives a session back when the turn that started it couldn’t be answered', async () => {
    const { db } = freshDatabase();
    await usage.trialTurn(db, 'u1', A, 'reply');
    await usage.trialTurn(db, 'u1', B, 'reply');
    await usage.giveBackTrial(db, 'u1', B);
    expect(await usage.trialTurn(db, 'u1', C, 'reply')).toBe(true);
  });

  test('caps a free account’s AI and voice requests in all', async () => {
    const { db } = freshDatabase();
    for (let request = 0; request < usage.FREE_AI_REQUESTS; request += 1) {
      await usage.useFreeRequest(db, 'u1');
    }
    expect(await codeOf(usage.useFreeRequest(db, 'u1'))).toBe('free_limit_reached');
    for (let request = 0; request < usage.FREE_VOICE_REQUESTS; request += 1) {
      await usage.useFreeVoice(db, 'u1');
    }
    expect(await codeOf(usage.useFreeVoice(db, 'u1'))).toBe('free_limit_reached');
  });

  test('applies to everyone but Plus, and goes with the account when it’s deleted', async () => {
    const { db, sqlite } = freshDatabase();
    expect(await usage.isPlus(db, 'u1')).toBe(false);
    sqlite.exec("INSERT INTO usage (uid, plan, month, used) VALUES ('p1', 'plus', '2026-12', 0)");
    expect(await usage.isPlus(db, 'p1')).toBe(true);
    await usage.trialTurn(db, 'u1', A, 'reply');
    await usage.forget(db, 'u1');
    expect(sqlite.prepare('SELECT COUNT(*) AS n FROM trial_sessions').get()).toEqual({ n: 0 });
  });
});

describe('the hourly upkeep', () => {
  test('never gives a trial back: a new month keeps it, and old reply counts go', async () => {
    const { db, sqlite } = freshDatabase();
    await usage.trialTurn(db, 'u1', A, 'reply');
    await usage.trialTurn(db, 'u1', B, 'reply');
    // A free row from an earlier month with nothing of the trial in it.
    sqlite.exec("INSERT INTO usage (uid, plan, month, used) VALUES ('old', 'free', '2020-1', 3)");
    const later = Date.now() + 60 * 86_400_000;
    await usage.expireCounts(db, later);
    expect(await codeOf(usage.trialTurn(db, 'u1', C, 'reply'))).toBe('free_limit_reached');
    expect(sqlite.prepare("SELECT COUNT(*) AS n FROM usage WHERE uid = 'old'").get()).toEqual({
      n: 0,
    });
    expect(sqlite.prepare('SELECT COUNT(*) AS n FROM trial_sessions').get()).toEqual({ n: 0 });
  });
});

describe('a free account’s requests', () => {
  beforeEach(() => {
    mockAsk.mockReset();
    mockAsk.mockResolvedValue({ safety: 'none', reply: 'That sounds hard.', offer_card: false });
  });

  const converse = (sessionId?: string) => ({
    action: 'converse',
    turns: [{ from: 'you', text: 'They read my message and said nothing.' }],
    ...(sessionId ? { sessionId } : {}),
  });

  test('a third session is refused before the AI is asked', async () => {
    const { db } = freshDatabase();
    const reflect = new Reflect(db, 'test-key', 'test-model');
    await reflect.handle('u1', converse(A));
    await reflect.handle('u1', converse(B));
    mockAsk.mockClear();
    expect(await codeOf(reflect.handle('u1', converse(C)))).toBe('free_limit_reached');
    expect(mockAsk).not.toHaveBeenCalled();
  });

  test('a session whose first answer failed isn’t counted', async () => {
    const { db } = freshDatabase();
    const reflect = new Reflect(db, 'test-key', 'test-model');
    mockAsk.mockRejectedValueOnce(new Error('the AI is down'));
    expect(await codeOf(reflect.handle('u1', converse(A)))).not.toBe('ok');
    await reflect.handle('u1', converse(B));
    expect(await codeOf(reflect.handle('u1', converse(C)))).toBe('ok');
  });

  test('crisis words always get help, even with the trial used up', async () => {
    const { db } = freshDatabase();
    const reflect = new Reflect(db, 'test-key', 'test-model');
    await reflect.handle('u1', converse(A));
    await reflect.handle('u1', converse(B));
    const crisis = {
      action: 'converse',
      sessionId: C,
      turns: [{ from: 'you', text: 'I want to kill myself' }],
    };
    expect(await codeOf(reflect.handle('u1', crisis))).toBe('crisis');
  });

  test('without a session id, every request is a session of its own', async () => {
    const { db } = freshDatabase();
    const reflect = new Reflect(db, 'test-key', 'test-model');
    await reflect.handle('u1', converse());
    await reflect.handle('u1', converse());
    expect(await codeOf(reflect.handle('u1', converse()))).toBe('free_limit_reached');
  });
});

/**
 * The free trial and request limits, counted in D1. A free account gets two Clarity Sessions,
 * once (the owner's decision): a session counts the first time the AI answers in it, each free
 * chat has up to eight replies, and a free account's AI and voice requests have a ceiling in all,
 * so no free account can cost more than its trial. Plus accounts keep the monthly count. Rows hold
 * ids, months and numbers only; nothing anyone wrote.
 */
import { freeLimit, freeReplies, slowDown } from './errors.js';

/** Matches FREE_TRIAL_SESSIONS in the app's src/domain/plans/plans.ts. */
export const FREE_TRIAL_SESSIONS = 2;
/** Matches FREE_REPLIES_PER_SESSION in the app's src/domain/plans/plans.ts. */
export const FREE_REPLIES_PER_SESSION = 8;
/**
 * The most AI requests a free account makes in all: two sessions of eight replies, their cards,
 * and some "Help me say it", with room to spare.
 */
export const FREE_AI_REQUESTS = 40;
/**
 * The most voice requests a free account makes in all. A two-minute call says a line and opens a
 * listening turn about a dozen times each; voice typing in the chat uses the same path.
 */
export const FREE_VOICE_REQUESTS = 60;
/** Plus accounts' monthly count, kept as it was. */
export const FREE_SESSIONS_PER_MONTH = 3;
/** How often one session can be laid out again, after an edit say, without counting again. */
const READINGS_PER_SESSION = 5;
const PER_MINUTE = 20;
const PER_DAY = 300;

export const monthKey = (now = new Date()) =>
  `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, '0')}`;

export function nextReset(now = new Date()): string {
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1))
    .toISOString()
    .slice(0, 10);
}

/** Stops a new session before it starts, so nobody meets the limit halfway through one. */
export async function checkCanStart(db: D1Database, uid: string): Promise<void> {
  const usage = await db
    .prepare('SELECT plan, month, used FROM usage WHERE uid = ?1')
    .bind(uid)
    .first<{ plan: string; month: string; used: number }>();
  if (
    usage &&
    usage.plan !== 'plus' &&
    usage.month === monthKey() &&
    usage.used >= FREE_SESSIONS_PER_MONTH
  ) {
    throw freeLimit(FREE_SESSIONS_PER_MONTH, nextReset());
  }
}

/**
 * Counts a session and returns its month, or throws when none are left. It's one statement, so
 * two requests at the same moment can't both take the last session.
 */
export async function countSession(db: D1Database, uid: string): Promise<string> {
  const month = monthKey();
  const counted = await db
    .prepare(
      `INSERT INTO usage (uid, month, used) VALUES (?1, ?2, 1)
       ON CONFLICT (uid) DO UPDATE SET
         used = CASE WHEN usage.month = excluded.month THEN usage.used + 1 ELSE 1 END,
         month = excluded.month
       WHERE usage.plan = 'plus' OR usage.month <> excluded.month OR usage.used < ?3
       RETURNING used`,
    )
    .bind(uid, month, FREE_SESSIONS_PER_MONTH)
    .first<{ used: number }>();
  if (!counted) {
    throw freeLimit(FREE_SESSIONS_PER_MONTH, nextReset());
  }
  return month;
}

/** Undoes a count when the AI couldn't lay the session out. */
export async function giveBack(db: D1Database, uid: string, month: string): Promise<void> {
  await db
    .prepare('UPDATE usage SET used = MAX(used - 1, 0) WHERE uid = ?1 AND month = ?2')
    .bind(uid, month)
    .run();
}

/** Whether this session was already counted, and may be laid out again for free. */
export async function alreadyCounted(
  db: D1Database,
  uid: string,
  sessionId: string | undefined,
): Promise<boolean> {
  if (!sessionId) {
    return false;
  }
  const seen = await db
    .prepare('SELECT readings FROM counted_sessions WHERE uid = ?1 AND session_id = ?2')
    .bind(uid, sessionId)
    .first<{ readings: number }>();
  return !!seen && seen.readings > 0 && seen.readings < READINGS_PER_SESSION;
}

export async function rememberCounted(
  db: D1Database,
  uid: string,
  sessionId: string | undefined,
): Promise<void> {
  if (!sessionId) {
    return;
  }
  await db
    .prepare(
      `INSERT INTO counted_sessions (uid, session_id, readings, at) VALUES (?1, ?2, 1, ?3)
       ON CONFLICT (uid, session_id) DO UPDATE SET readings = readings + 1, at = excluded.at`,
    )
    .bind(uid, sessionId, Date.now())
    .run();
}

/** Whether the account is on Plus. Everyone else is on the free trial. */
export async function isPlus(db: D1Database, uid: string): Promise<boolean> {
  const row = await db
    .prepare('SELECT plan FROM usage WHERE uid = ?1')
    .bind(uid)
    .first<{ plan: string }>();
  return row?.plan === 'plus';
}

/** Adds one to a free account's running total in `column`, or throws once it's at `limit`. */
async function useFree(
  db: D1Database,
  uid: string,
  column: 'ai_used' | 'voice_used' | 'trial_used',
  limit: number,
): Promise<boolean> {
  const counted = await db
    .prepare(
      `INSERT INTO usage (uid, month, ${column}) VALUES (?1, ?2, 1)
       ON CONFLICT (uid) DO UPDATE SET ${column} = usage.${column} + 1
       WHERE usage.${column} < ?3
       RETURNING ${column} AS used`,
    )
    .bind(uid, monthKey(), limit)
    .first<{ used: number }>();
  return !!counted;
}

/** One more AI request from a free account, within its ceiling. */
export async function useFreeRequest(db: D1Database, uid: string): Promise<void> {
  if (!(await useFree(db, uid, 'ai_used', FREE_AI_REQUESTS))) {
    throw freeLimit(FREE_TRIAL_SESSIONS, null);
  }
}

/** One more voice request from a free account, within its ceiling. */
export async function useFreeVoice(db: D1Database, uid: string): Promise<void> {
  if (!(await useFree(db, uid, 'voice_used', FREE_VOICE_REQUESTS))) {
    throw freeLimit(FREE_TRIAL_SESSIONS, null);
  }
}

/**
 * A free account's turn in a session: a `reply` while talking it through, or its `card`. The
 * first one in a session starts it, which takes one of the trial's sessions; a reply past the
 * session's eight is refused, so the app moves on to the card. Returns whether this turn started
 * the session, so it can be given back if the AI then couldn't answer.
 */
export async function trialTurn(
  db: D1Database,
  uid: string,
  sessionId: string,
  kind: 'reply' | 'card',
): Promise<boolean> {
  const first = kind === 'reply' ? 1 : 0;
  const started = await db
    .prepare(
      `INSERT INTO trial_sessions (uid, session_id, replies, at) VALUES (?1, ?2, ?3, ?4)
       ON CONFLICT (uid, session_id) DO NOTHING
       RETURNING session_id`,
    )
    .bind(uid, sessionId, first, Date.now())
    .first<{ session_id: string }>();
  if (started) {
    if (!(await useFree(db, uid, 'trial_used', FREE_TRIAL_SESSIONS))) {
      await db
        .prepare('DELETE FROM trial_sessions WHERE uid = ?1 AND session_id = ?2')
        .bind(uid, sessionId)
        .run();
      throw freeLimit(FREE_TRIAL_SESSIONS, null);
    }
    return true;
  }
  if (kind === 'reply') {
    const replied = await db
      .prepare(
        `UPDATE trial_sessions SET replies = replies + 1
         WHERE uid = ?1 AND session_id = ?2 AND replies < ?3
         RETURNING replies`,
      )
      .bind(uid, sessionId, FREE_REPLIES_PER_SESSION)
      .first<{ replies: number }>();
    if (!replied) {
      throw freeReplies(FREE_REPLIES_PER_SESSION);
    }
  }
  return false;
}

/** Gives a session back when the AI couldn't answer the turn that started it. */
export async function giveBackTrial(db: D1Database, uid: string, sessionId: string): Promise<void> {
  await db.batch([
    db
      .prepare('DELETE FROM trial_sessions WHERE uid = ?1 AND session_id = ?2')
      .bind(uid, sessionId),
    db.prepare('UPDATE usage SET trial_used = MAX(trial_used - 1, 0) WHERE uid = ?1').bind(uid),
  ]);
}

/**
 * Request limits for each person: the AI gets at most 20 requests a minute and 300 a day; the
 * voice, which asks once for every line said and every turn heard, 60 a minute and 1,500 a day.
 */
const LIMITS = {
  ai: { prefix: '', perMinute: PER_MINUTE, perDay: PER_DAY },
  voice: { prefix: 'v', perMinute: 60, perDay: 1500 },
} as const;

export async function limitRequests(
  db: D1Database,
  uid: string,
  kind: keyof typeof LIMITS = 'ai',
): Promise<void> {
  const { prefix, perMinute, perDay } = LIMITS[kind];
  const now = Date.now();
  const minute = `${prefix}m${Math.floor(now / 60_000)}`;
  const day = `${prefix}d${Math.floor(now / 86_400_000)}`;
  const bump = db.prepare(
    `INSERT INTO request_counts (uid, bucket, count) VALUES (?1, ?2, 1)
     ON CONFLICT (uid, bucket) DO UPDATE SET count = count + 1
     RETURNING count`,
  );
  const [inMinute, inDay] = await db.batch<{ count: number }>([
    bump.bind(uid, minute),
    bump.bind(uid, day),
    // Old buckets of the same kind go as new ones arrive.
    db
      .prepare(
        `DELETE FROM request_counts WHERE uid = ?1 AND bucket NOT IN (?2, ?3)
         AND (bucket LIKE 'v%') = ?4`,
      )
      .bind(uid, minute, day, prefix === 'v' ? 1 : 0),
  ]);
  if ((inMinute.results[0]?.count ?? 0) > perMinute || (inDay.results[0]?.count ?? 0) > perDay) {
    throw slowDown();
  }
}

/** Everything kept for an account, gone, when the person deletes it. */
export async function forget(db: D1Database, uid: string): Promise<void> {
  await db.batch([
    db.prepare('DELETE FROM usage WHERE uid = ?1').bind(uid),
    db.prepare('DELETE FROM counted_sessions WHERE uid = ?1').bind(uid),
    db.prepare('DELETE FROM trial_sessions WHERE uid = ?1').bind(uid),
    db.prepare('DELETE FROM request_counts WHERE uid = ?1').bind(uid),
  ]);
}

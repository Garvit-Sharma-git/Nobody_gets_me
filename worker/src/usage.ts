/**
 * Free sessions, three a month, counted in D1 when the AI lays a session out, and request
 * limits. Rows hold ids, months and numbers only; nothing anyone wrote.
 */
import { freeLimit, slowDown } from './errors.js';

/** Matches FREE_SESSIONS_PER_MONTH in the app's src/domain/plans/plans.ts. */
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

/** Everything kept for an account, for the person's own copy of their data. */
export async function held(db: D1Database, uid: string) {
  const [usage, sessions, requests] = await db.batch<Record<string, string | number>>([
    db.prepare('SELECT plan, month, used FROM usage WHERE uid = ?1').bind(uid),
    db
      .prepare('SELECT readings, at FROM counted_sessions WHERE uid = ?1 ORDER BY at DESC')
      .bind(uid),
    db.prepare('SELECT bucket, count FROM request_counts WHERE uid = ?1').bind(uid),
  ]);
  const row = usage.results[0];
  return {
    plan: String(row?.plan ?? 'free'),
    month: row ? String(row.month) : null,
    sessionsUsed: Number(row?.used ?? 0),
    countedSessions: sessions.results.map(({ readings, at }) => ({
      at: new Date(Number(at)).toISOString(),
      readings: Number(readings),
    })),
    requests: requests.results.map(({ bucket, count }) => ({
      period: `${String(bucket).startsWith('v') ? 'voice ' : ''}${String(bucket).includes('m') ? 'minute' : 'day'}`,
      count: Number(count),
    })),
  };
}

/** How long a counted session is remembered: far longer than anyone goes on editing one card. */
export const SESSION_DAYS = 30;

/**
 * Deletes rows that no longer decide anything, whoever they belong to: last month's count on the
 * free plan, sessions counted over 30 days ago, requests from minutes and days that are over, and
 * listening tickets nobody used.
 * An account on Plus keeps its row, because that row is what says it's on Plus.
 */
export async function expireCounts(db: D1Database, now = Date.now()): Promise<void> {
  const period = "CAST(substr(ltrim(bucket, 'v'), 2) AS INTEGER)";
  await db.batch([
    db
      .prepare("DELETE FROM usage WHERE plan = 'free' AND month < ?1")
      .bind(monthKey(new Date(now))),
    db.prepare('DELETE FROM counted_sessions WHERE at < ?1').bind(now - SESSION_DAYS * 86_400_000),
    db
      .prepare(
        `DELETE FROM request_counts
         WHERE (ltrim(bucket, 'v') LIKE 'm%' AND ${period} < ?1)
            OR (ltrim(bucket, 'v') LIKE 'd%' AND ${period} < ?2)`,
      )
      .bind(Math.floor(now / 60_000), Math.floor(now / 86_400_000)),
    db.prepare('DELETE FROM listen_tickets WHERE expires_at <= ?1').bind(now),
  ]);
}

/** Everything kept for an account, gone, when the person deletes it. */
export async function forget(db: D1Database, uid: string): Promise<void> {
  await db.batch([
    db.prepare('DELETE FROM usage WHERE uid = ?1').bind(uid),
    db.prepare('DELETE FROM counted_sessions WHERE uid = ?1').bind(uid),
    db.prepare('DELETE FROM request_counts WHERE uid = ?1').bind(uid),
    db.prepare('DELETE FROM listen_tickets WHERE uid = ?1').bind(uid),
  ]);
}

/**
 * Accounts someone started with an email and never confirmed. They can't use anything, and all
 * they are is an email address and a password, so after 30 days they go.
 *
 * Firebase only lets a Google service account list or delete accounts, so this is the one place
 * the Worker uses one (`FIREBASE_UPKEEP_KEY`; its narrow role is in README.md). Without the key it
 * does nothing. With it, it only counts, until `UNCONFIRMED_ACCOUNTS` is "delete".
 *
 * Each run looks at one page of accounts and remembers where it got to, which keeps it inside the
 * free plan's 10 ms of computing.
 */
import { importPKCS8, SignJWT } from 'jose';

export type UpkeepEnv = {
  DB: D1Database;
  FIREBASE_PROJECT_ID: string;
  UNCONFIRMED_ACCOUNTS?: string;
  FIREBASE_UPKEEP_KEY?: string;
};

export const UNCONFIRMED_DAYS = 30;
const PAGE = 200;
const JOB = 'unconfirmed';
const ANSWER_WITHIN_MS = 10_000;

export type StoredAccount = {
  localId: string;
  emailVerified?: boolean;
  disabled?: boolean;
  phoneNumber?: string;
  customAuth?: boolean;
  /** Milliseconds since 1970, as text. */
  createdAt?: string;
  lastLoginAt?: string;
  /** An ISO time. */
  lastRefreshAt?: string;
  providerUserInfo?: { providerId?: string }[];
};

/**
 * Whether an account may be deleted. Everything has to say so: its email isn't confirmed, a
 * password is the only way into it, and nobody made it, logged in or kept it open in the last 30
 * days. One that was disabled by hand stays, so it can't be made again. Anything unclear stays.
 */
export function isAbandoned(account: StoredAccount, now: number): boolean {
  const providers = account.providerUserInfo ?? [];
  if (
    account.emailVerified === true ||
    account.disabled === true ||
    account.customAuth === true ||
    account.phoneNumber ||
    providers.length === 0 ||
    providers.some((info) => info.providerId !== 'password')
  ) {
    return false;
  }
  const created = Number(account.createdAt);
  if (!(created > 0)) {
    return false;
  }
  const times = [
    created,
    account.lastLoginAt === undefined ? 0 : Number(account.lastLoginAt),
    account.lastRefreshAt === undefined ? 0 : Date.parse(account.lastRefreshAt),
  ];
  const latest = Math.max(...times);
  return Number.isFinite(latest) && now - latest > UNCONFIRMED_DAYS * 86_400_000;
}

export type ServiceKey = { project_id?: string; client_email: string; private_key: string };

/** Google answered with an error. Its words are never kept: they can name an account. */
export class GoogleRefused extends Error {
  constructor(readonly status: number) {
    super('refused');
  }
}

export async function ask<T>(url: string, init: RequestInit): Promise<T> {
  const response = await fetch(url, { ...init, signal: AbortSignal.timeout(ANSWER_WITHIN_MS) });
  if (!response.ok) {
    throw new GoogleRefused(response.status);
  }
  return (await response.json()) as T;
}

/** A short-lived Google token for this service account. Shared with admin.ts. */
export async function accessToken(key: ServiceKey): Promise<string> {
  const audience = 'https://oauth2.googleapis.com/token';
  const assertion = await new SignJWT({
    scope: 'https://www.googleapis.com/auth/firebase https://www.googleapis.com/auth/datastore',
  })
    .setProtectedHeader({ alg: 'RS256' })
    .setIssuer(key.client_email)
    .setAudience(audience)
    .setIssuedAt()
    .setExpirationTime('5m')
    .sign(await importPKCS8(key.private_key, 'RS256'));
  const { access_token } = await ask<{ access_token: string }>(audience, {
    method: 'POST',
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion,
    }),
  });
  return access_token;
}

/** Looks at the next page of accounts. Null when there's no key to look with. */
export async function deleteUnconfirmed(
  env: UpkeepEnv,
  now = Date.now(),
): Promise<{ count: number; deleted: boolean } | null> {
  if (!env.FIREBASE_UPKEEP_KEY) {
    return null;
  }
  const key = JSON.parse(env.FIREBASE_UPKEEP_KEY) as ServiceKey;
  const project = env.FIREBASE_PROJECT_ID;
  if (key.project_id !== project) {
    // A key for another project, such as production's in development, is never used.
    throw new TypeError('key for another project');
  }
  const authorization = `Bearer ${await accessToken(key)}`;
  const accounts = `https://identitytoolkit.googleapis.com/v1/projects/${project}/accounts`;

  const saved = await env.DB.prepare('SELECT next FROM upkeep WHERE job = ?1')
    .bind(JOB)
    .first<{ next: string }>();
  const query = new URLSearchParams({ maxResults: String(PAGE) });
  if (saved) {
    query.set('nextPageToken', saved.next);
  }
  let page: { users?: StoredAccount[]; nextPageToken?: string };
  try {
    page = await ask(`${accounts}:batchGet?${query}`, { headers: { authorization } });
  } catch (error) {
    if (saved && error instanceof GoogleRefused && error.status === 400) {
      // The place it got to is no longer good, so the next run starts from the beginning.
      await env.DB.prepare('DELETE FROM upkeep WHERE job = ?1').bind(JOB).run();
    }
    throw error;
  }

  const ids = (page.users ?? [])
    .filter((account) => isAbandoned(account, now))
    .map((account) => account.localId);
  const deleting = env.UNCONFIRMED_ACCOUNTS === 'delete';
  let left = 0;
  if (deleting && ids.length > 0) {
    const post = (url: string, body: object) =>
      ask<{ errors?: unknown[] }>(url, {
        method: 'POST',
        headers: { authorization, 'content-type': 'application/json' },
        body: JSON.stringify(body),
      });
    // The record first, while the account that explains it is still there: older versions wrote the
    // age outcome before the email was confirmed. Deleting one that doesn't exist is fine.
    const documents = `projects/${project}/databases/(default)/documents`;
    await post(`https://firestore.googleapis.com/v1/${documents}:commit`, {
      writes: ids.map((id) => ({ delete: `${documents}/users/${id}` })),
    });
    // `force` because Firebase otherwise deletes only disabled accounts.
    left =
      (await post(`${accounts}:batchDelete`, { localIds: ids, force: true })).errors?.length ?? 0;
  }

  // Remembered only now, so a run that failed looks at the same page again.
  await (
    page.nextPageToken
      ? env.DB.prepare(
          'INSERT INTO upkeep (job, next) VALUES (?1, ?2) ON CONFLICT (job) DO UPDATE SET next = excluded.next',
        ).bind(JOB, page.nextPageToken)
      : env.DB.prepare('DELETE FROM upkeep WHERE job = ?1').bind(JOB)
  ).run();
  return { count: ids.length - left, deleted: deleting };
}

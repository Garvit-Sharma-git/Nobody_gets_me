/**
 * The owner's list of accounts, for the admin page (`POST /admin/accounts`): who has an account,
 * when each was last signed in, who asked for Plus and who is on it.
 *
 * It only reads, and only what's already kept: the account itself from Firebase Auth, four moments
 * from its Firestore record, and its plan and sessions used from D1. Nothing anyone wrote or said
 * is kept on a server, so none of it can be here.
 *
 * Firebase lets only a Google service account list accounts, so this has its own key
 * (`FIREBASE_ADMIN_KEY`; its read-only role is in README.md), apart from the upkeep's, which can
 * delete. Who may ask is in auth.ts (`signedInAdmin`), by `ADMIN_EMAILS`. With neither set, the
 * address answers as if it didn't exist.
 */
import { adminNotSetUp, adminUnavailable } from './errors.js';
import { kindOf, report } from './log.js';
import { accessToken, ask, GoogleRefused, type ServiceKey } from './unconfirmed.js';

export type AdminEnv = {
  DB: D1Database;
  FIREBASE_PROJECT_ID: string;
  /** The admins' emails, separated by commas. Kept as a secret, so it's never in the code. */
  ADMIN_EMAILS?: string;
  /** A Google service account's key, as JSON, that may only read accounts and their records. */
  FIREBASE_ADMIN_KEY?: string;
};

/** The most accounts one answer lists. Past it, the answer says it isn't complete. */
export const MOST_ACCOUNTS = 2000;
const AUTH_PAGE = 500;
const RECORD_PAGE = 300;
const DAY_MS = 86_400_000;

export const adminEmails = (env: AdminEnv): string[] =>
  (env.ADMIN_EMAILS ?? '')
    .split(',')
    .map((email) => email.trim().toLowerCase())
    .filter(Boolean);

type StoredAccount = {
  localId: string;
  email?: string;
  emailVerified?: boolean;
  disabled?: boolean;
  /** Milliseconds since 1970, as text. */
  createdAt?: string;
  lastLoginAt?: string;
  /** An ISO time. */
  lastRefreshAt?: string;
  providerUserInfo?: { providerId?: string }[];
};

type StoredRecord = {
  name: string;
  fields?: Record<string, { stringValue?: unknown } | undefined>;
};

export type AdminAccount = {
  email: string | null;
  emailConfirmed: boolean;
  signInWith: string[];
  disabled: boolean;
  createdAt: string | null;
  /** The last time they signed in with their password or Google. */
  lastSignInAt: string | null;
  /** The last time the app was open and signed in: the later of signing in and staying signed in. */
  lastActiveAt: string | null;
  age: 'adult' | 'under-18' | 'not-answered';
  onboarded: boolean;
  plusRequestedAt: string | null;
  plan: 'free' | 'plus';
  sessionsUsed: number;
};

export type AdminOverview = {
  asOf: string;
  /** False when there were more accounts than one answer lists. */
  complete: boolean;
  totals: {
    accounts: number;
    active: { day: number; week: number; month: number };
    onboarded: number;
    plusRequests: number;
    subscribers: number;
  };
  accounts: AdminAccount[];
};

const iso = (ms: number) => (Number.isFinite(ms) && ms > 0 ? new Date(ms).toISOString() : null);
const moment = (field: { stringValue?: unknown } | undefined) =>
  typeof field?.stringValue === 'string' ? iso(Date.parse(field.stringValue)) : null;

/** Every account, newest activity first. */
export async function adminAccounts(env: AdminEnv, now = Date.now()): Promise<AdminOverview> {
  if (!env.FIREBASE_ADMIN_KEY) {
    throw adminNotSetUp();
  }
  let stored: StoredAccount[];
  let records: Map<string, StoredRecord['fields']>;
  let complete: boolean;
  try {
    const key = JSON.parse(env.FIREBASE_ADMIN_KEY) as ServiceKey;
    const project = env.FIREBASE_PROJECT_ID;
    if (key.project_id !== project) {
      // A key for another project, such as production's in development, is never used.
      throw new TypeError('key for another project');
    }
    const headers = { authorization: `Bearer ${await accessToken(key)}` };
    [{ stored, complete }, records] = await Promise.all([
      listAccounts(project, headers),
      listRecords(project, headers),
    ]);
  } catch (error) {
    // The status or the kind only: Google's words can name an account.
    report('admin: accounts failed', {
      kind: kindOf(error),
      ...(error instanceof GoogleRefused ? { status: error.status } : {}),
    });
    throw adminUnavailable();
  }

  const usage = new Map<string, { plan: string; used: number }>();
  const rows = await env.DB.prepare('SELECT uid, plan, trial_used FROM usage').all<{
    uid: string;
    plan: string;
    trial_used: number;
  }>();
  for (const row of rows.results) {
    usage.set(row.uid, { plan: row.plan, used: Number(row.trial_used) });
  }

  const accounts = stored.map((account): AdminAccount => {
    const record = records.get(account.localId);
    const counted = usage.get(account.localId);
    const signedIn = account.lastLoginAt === undefined ? 0 : Number(account.lastLoginAt);
    const refreshed = account.lastRefreshAt === undefined ? 0 : Date.parse(account.lastRefreshAt);
    return {
      email: account.email ?? null,
      emailConfirmed: account.emailVerified === true,
      signInWith: (account.providerUserInfo ?? []).flatMap((info) =>
        typeof info.providerId === 'string' ? [info.providerId] : [],
      ),
      disabled: account.disabled === true,
      createdAt: iso(Number(account.createdAt)),
      lastSignInAt: iso(signedIn),
      lastActiveAt: iso(Math.max(signedIn || 0, refreshed || 0)),
      age: moment(record?.ageBlockedAt)
        ? 'under-18'
        : moment(record?.adultConfirmedAt)
          ? 'adult'
          : 'not-answered',
      onboarded: moment(record?.onboardingCompletedAt) !== null,
      plusRequestedAt: moment(record?.plusRequestedAt),
      plan: counted?.plan === 'plus' ? 'plus' : 'free',
      sessionsUsed: counted?.used ?? 0,
    };
  });
  accounts.sort((a, b) => (b.lastActiveAt ?? '').localeCompare(a.lastActiveAt ?? ''));

  const activeWithin = (days: number) =>
    accounts.filter(
      (account) =>
        account.lastActiveAt !== null && now - Date.parse(account.lastActiveAt) <= days * DAY_MS,
    ).length;
  return {
    asOf: new Date(now).toISOString(),
    complete,
    totals: {
      accounts: accounts.length,
      active: { day: activeWithin(1), week: activeWithin(7), month: activeWithin(30) },
      onboarded: accounts.filter((account) => account.onboarded).length,
      plusRequests: accounts.filter((account) => account.plusRequestedAt !== null).length,
      subscribers: accounts.filter((account) => account.plan === 'plus').length,
    },
    accounts,
  };
}

async function listAccounts(
  project: string,
  headers: Record<string, string>,
): Promise<{ stored: StoredAccount[]; complete: boolean }> {
  const stored: StoredAccount[] = [];
  let next: string | undefined;
  do {
    const query = new URLSearchParams({ maxResults: String(AUTH_PAGE) });
    if (next) {
      query.set('nextPageToken', next);
    }
    const page = await ask<{ users?: StoredAccount[]; nextPageToken?: string }>(
      `https://identitytoolkit.googleapis.com/v1/projects/${project}/accounts:batchGet?${query}`,
      { headers },
    );
    stored.push(...(page.users ?? []));
    next = page.nextPageToken;
  } while (next && stored.length < MOST_ACCOUNTS);
  return { stored: stored.slice(0, MOST_ACCOUNTS), complete: !next };
}

/** The four moments of each record the page shows, by account id. Nothing else is asked for. */
async function listRecords(
  project: string,
  headers: Record<string, string>,
): Promise<Map<string, StoredRecord['fields']>> {
  const records = new Map<string, StoredRecord['fields']>();
  let next: string | undefined;
  do {
    const query = new URLSearchParams({ pageSize: String(RECORD_PAGE) });
    for (const field of [
      'adultConfirmedAt',
      'ageBlockedAt',
      'onboardingCompletedAt',
      'plusRequestedAt',
    ]) {
      query.append('mask.fieldPaths', field);
    }
    if (next) {
      query.set('pageToken', next);
    }
    const page = await ask<{ documents?: StoredRecord[]; nextPageToken?: string }>(
      `https://firestore.googleapis.com/v1/projects/${project}/databases/(default)/documents/users?${query}`,
      { headers },
    );
    for (const record of page.documents ?? []) {
      records.set(record.name.slice(record.name.lastIndexOf('/') + 1), record.fields);
    }
    next = page.nextPageToken;
  } while (next && records.size < MOST_ACCOUNTS);
  return records;
}

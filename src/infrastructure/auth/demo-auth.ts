import AsyncStorage from '@react-native-async-storage/async-storage';

import type { AccountRecord } from '@/application/ports/account-record';
import type { AuthResult, AuthService, AuthUser } from '@/application/ports/auth';
import {
  adultOf,
  blockedOf,
  CLEARED_SETUP,
  preferencesOf,
  setupOf,
  type StoredRecord,
  storedChanges,
} from '@/infrastructure/auth/account-setup';
import { createSessionCell } from '@/infrastructure/auth/session-cell';

const KEY = 'ngm.demo-account';
/** Each demo account's record, by email, so logging back in finds it, as a real account would. */
const RECORDS = 'ngm.demo-records';
const OK: AuthResult = { ok: true };

const cell = createSessionCell();
let loading: Promise<void> | null = null;

async function readRecords(): Promise<Record<string, StoredRecord>> {
  try {
    return JSON.parse((await AsyncStorage.getItem(RECORDS)) ?? '{}') as Record<
      string,
      StoredRecord
    >;
  } catch {
    return {};
  }
}

/**
 * Writes one at a time, in the order they were asked for, as Firestore does for one phone.
 * Otherwise two quick changes could each read the record before the other wrote it.
 */
let writing: Promise<void> = Promise.resolve();

function writeRecord(email: string, changes: StoredRecord | null): Promise<void> {
  const write = writing.then(async () => {
    const records = await readRecords();
    if (changes === null) {
      delete records[email];
    } else {
      records[email] = { ...records[email], ...changes };
    }
    await AsyncStorage.setItem(RECORDS, JSON.stringify(records));
  });
  // A failed write fails for its caller, never for the next one in line.
  writing = write.catch(() => {});
  return write;
}

/**
 * Signs in as the demo account for this email, with whatever its record remembers. With Google
 * from the log-in screen, an account with no record yet is a new one, as Firebase would make.
 */
async function signIn(
  email: string,
  adultConfirmedAt: string | null = null,
  { google = false }: { google?: boolean } = {},
): Promise<void> {
  const records = await readRecords();
  const newAccount = google && !adultConfirmedAt && !records[email];
  // As with a real account, the age outcome is written once and never changed.
  if (adultConfirmedAt && !adultOf(records[email])) {
    await writeRecord(email, { adultConfirmedAt }).catch(() => {});
  }
  const record = (await readRecords())[email];
  const user: AuthUser = {
    id: `demo-${email}`,
    email,
    adultConfirmedAt: adultOf(record),
    ageBlockedAt: blockedOf(record),
    setup: setupOf(record),
    preferences: preferencesOf(record),
    newAccount,
  };
  cell.set(user);
  await AsyncStorage.setItem(KEY, JSON.stringify(user)).catch(() => {});
}

/**
 * Accounts for when no backend is configured, clearly labelled as a demo: nothing leaves the
 * phone, any email and password work, and no email needs confirming.
 */
export const demoAuth: AuthService = {
  kind: 'demo',
  loaded: cell.loaded,
  user: cell.user,
  pendingEmail: cell.pending,
  watch: cell.watch,

  load() {
    loading ??= (async () => {
      try {
        const saved = await AsyncStorage.getItem(KEY);
        const user = saved ? (JSON.parse(saved) as Partial<AuthUser> & AuthUser) : null;
        // A session saved before accounts remembered how the app was set up has no `setup`.
        cell.set(
          user
            ? {
                ...user,
                ageBlockedAt: user.ageBlockedAt ?? null,
                setup: user.setup ?? null,
                newAccount: user.newAccount ?? false,
              }
            : null,
        );
      } catch {
        cell.set(null);
      } finally {
        cell.markLoaded();
      }
    })();
    return loading;
  },

  async signUp(email, _password, adultConfirmedAt) {
    await signIn(email, adultConfirmedAt);
    return { ok: true, needsConfirmation: false };
  },
  resendConfirmation: async () => OK,
  checkConfirmation: async () => OK,
  async logIn(email) {
    await signIn(email);
    return OK;
  },
  async continueWithGoogle(adultConfirmedAt) {
    await signIn('google@demo.example', adultConfirmedAt, { google: true });
    return OK;
  },
  sendPasswordReset: async () => OK,
  async logOut() {
    cell.set(null);
    await AsyncStorage.removeItem(KEY).catch(() => {});
  },
  async deleteAccount(first) {
    try {
      await first?.();
    } catch {
      return { ok: false, error: 'offline' };
    }
    const email = cell.user()?.email;
    if (email) {
      await writeRecord(email, null).catch(() => {});
    }
    await this.logOut();
    return OK;
  },
  async discardNewAccount() {
    const user = cell.user();
    const deleted = Boolean(user?.newAccount);
    // Only a new account; it has no record, and gets none.
    if (user && deleted) {
      await writeRecord(user.email, null).catch(() => {});
    }
    await this.logOut();
    return deleted ? 'deleted' : 'not-deleted';
  },
};

/** The demo account's record, kept on this phone like everything else in the demo. */
export const demoAccountRecord: AccountRecord = {
  async save(changes) {
    const email = cell.user()?.email;
    if (!email) {
      throw new Error('not signed in');
    }
    const stored = storedChanges(changes);
    // The age outcome never changes once the record has one, as the Firestore rules insist.
    if (stored.adultConfirmedAt !== undefined && cell.user()?.adultConfirmedAt) {
      delete stored.adultConfirmedAt;
    }
    await writeRecord(email, stored);
  },
  async clearSetup() {
    const email = cell.user()?.email;
    if (!email) {
      throw new Error('not signed in');
    }
    await writeRecord(email, CLEARED_SETUP);
  },
};

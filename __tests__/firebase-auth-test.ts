import AsyncStorage from '@react-native-async-storage/async-storage';

import { accountDeletion, deleteAccount, logOut } from '@/composition/auth';
import { useOnboardingStore, useReflectionsStore } from '@/composition/stores';
import { sampleReflections } from '@/domain/cards/samples';
import { firebaseAccountRecord } from '@/infrastructure/auth/firebase-account-record';
import { firebaseAuth } from '@/infrastructure/auth/firebase-auth';

/** Real accounts, against a stand-in for Firebase that can fail in the ways a phone sees. */
type FakeUser = {
  uid: string;
  email: string;
  emailVerified: boolean;
  providerData: { providerId: string }[];
  metadata: { lastSignInTime?: string; creationTime?: string };
  getIdTokenResult: () => Promise<{ claims: { email_verified?: boolean } }>;
  getIdToken: (fresh?: boolean) => Promise<string>;
};

let notify: (user: FakeUser | null) => void;
const fakeAuth: { currentUser: FakeUser | null } = { currentUser: null };

jest.mock('@/infrastructure/backend/firebase', () => ({
  requireFirebase: () => ({ auth: fakeAuth, db: {} }),
}));
jest.mock('@/infrastructure/backend/env', () => ({
  ...jest.requireActual('@/infrastructure/backend/env'),
  isFirebaseConfigured: true,
  env: { aiUrl: 'https://ai.example', googleWebClientId: null },
}));
const mockReauthenticate = jest.fn(async (..._args: unknown[]) => 'reauthenticated');
jest.mock('@/infrastructure/auth/google-credential', () => ({
  googleSignIn: jest.fn(),
  googleReauthenticate: (...args: unknown[]) => mockReauthenticate(...args),
  forgetGoogle: jest.fn(async () => undefined),
}));
const mockCallWorker = jest.fn(async (..._args: unknown[]) => new Response('{}'));
jest.mock('@/infrastructure/ai/remote-engine', () => ({
  callWorker: (...args: unknown[]) => mockCallWorker(...args),
}));
const mockCreateUser = jest.fn();
const mockSignOut = jest.fn();
const mockDeleteUser = jest.fn();
jest.mock('firebase/auth', () => ({
  onAuthStateChanged: (_auth: unknown, listener: (user: FakeUser | null) => void) => {
    notify = listener;
  },
  signOut: () => mockSignOut(),
  deleteUser: (user: FakeUser) => mockDeleteUser(user),
  createUserWithEmailAndPassword: (...args: unknown[]) => mockCreateUser(...args),
  reload: jest.fn(),
  sendEmailVerification: jest.fn(),
  sendPasswordResetEmail: jest.fn(),
  signInWithEmailAndPassword: jest.fn(),
}));
const mockDeleteDoc = jest.fn(async (_ref: string) => undefined);
const mockSetDoc = jest.fn(async (..._args: unknown[]) => undefined);
let mockRecord: Record<string, unknown> | undefined = {};
jest.mock('firebase/firestore', () => ({
  doc: (_db: unknown, ...path: string[]) => path.join('/'),
  collection: (_db: unknown, ...path: string[]) => path.join('/'),
  query: (ref: string) => ref,
  limit: () => null,
  // The record, read as someone signs in; the account keeps no history, so there's none to read.
  getDoc: async (ref: string) =>
    ref.startsWith('users/') && ref.split('/').length === 2
      ? { exists: () => mockRecord !== undefined, data: () => mockRecord }
      : { exists: () => false, data: () => undefined },
  getDocs: async () => ({ empty: true, docs: [] }),
  setDoc: (...args: unknown[]) => mockSetDoc(...args),
  deleteDoc: (ref: string) => mockDeleteDoc(ref),
}));

const sam = (changes: Partial<FakeUser> = {}): FakeUser => ({
  uid: 'u1',
  email: 'sam@example.com',
  emailVerified: true,
  providerData: [{ providerId: 'password' }],
  metadata: { lastSignInTime: new Date().toUTCString() },
  getIdTokenResult: async () => ({ claims: { email_verified: true } }),
  getIdToken: async () => 'token',
  ...changes,
});

/** Firebase reports a signed-in person, and the adapter reads their record. */
async function signIn(user: FakeUser) {
  fakeAuth.currentUser = user;
  notify(user);
  await new Promise((resolve) => setTimeout(resolve, 0));
}

beforeAll(async () => {
  const loading = firebaseAuth.load();
  notify(null);
  await loading;
});

beforeEach(() => {
  jest.clearAllMocks();
  mockRecord = { adultConfirmedAt: '2026-01-01T00:00:00.000Z' };
  mockCallWorker.mockReset().mockImplementation(async () => new Response('{}'));
  mockDeleteDoc.mockReset().mockResolvedValue(undefined);
  mockDeleteUser.mockReset();
  mockSignOut.mockResolvedValue(undefined);
  mockDeleteUser.mockResolvedValue(undefined);
  useReflectionsStore.setState({ reflections: sampleReflections() });
});

test('a confirmed account is signed in, with when it confirmed being 18', async () => {
  await signIn(sam());
  expect(firebaseAuth.user()).toEqual({
    id: 'u1',
    email: 'sam@example.com',
    adultConfirmedAt: '2026-01-01T00:00:00.000Z',
    ageBlockedAt: null,
    setup: null,
    preferences: null,
    newAccount: false,
  });
});

test('signing in reads how the account set the app up, in the same read', async () => {
  mockRecord = {
    adultConfirmedAt: '2026-01-01T00:00:00.000Z',
    privacyConsent: { version: 'v9', acceptedAt: '2026-01-02T00:00:00.000Z' },
    safetyAcknowledgedAt: '2026-01-02T00:00:00.000Z',
    onboardingCompletedAt: '2026-01-02T00:00:00.000Z',
    interests: ['work'],
    supportMode: 'listen',
  };
  await signIn(sam({ uid: 'u2' }));
  expect(firebaseAuth.user()?.setup).toEqual({
    privacyConsent: { version: 'v9', acceptedAt: '2026-01-02T00:00:00.000Z' },
    safetyAcknowledgedAt: '2026-01-02T00:00:00.000Z',
    completedAt: '2026-01-02T00:00:00.000Z',
    interests: ['work'],
    supportMode: 'listen',
  });
});

test('the account record is merged into, never replaced, and only by its own account', async () => {
  await signIn(sam());
  await firebaseAccountRecord.save({
    completedAt: '2026-01-03T00:00:00.000Z',
    interests: ['dating'],
  });
  expect(mockSetDoc).toHaveBeenLastCalledWith(
    'users/u1',
    { onboardingCompletedAt: '2026-01-03T00:00:00.000Z', interests: ['dating'] },
    { merge: true },
  );
  await firebaseAccountRecord.clearSetup();
  expect(mockSetDoc).toHaveBeenLastCalledWith(
    'users/u1',
    {
      privacyConsent: null,
      safetyAcknowledgedAt: null,
      onboardingCompletedAt: null,
      interests: [],
      supportMode: null,
      preferences: null,
      plusRequestedAt: null,
    },
    { merge: true },
  );

  fakeAuth.currentUser = null;
  mockSetDoc.mockClear();
  // Nobody signed in: the write fails, for the screen to say so, and nothing is sent.
  await expect(firebaseAccountRecord.save({ interests: ['work'] })).rejects.toThrow();
  expect(mockSetDoc).not.toHaveBeenCalled();
});

test('an email that isn’t confirmed yet isn’t signed in, but is waiting', async () => {
  await signIn(sam({ emailVerified: false }));
  expect(firebaseAuth.user()).toBeNull();
  expect(firebaseAuth.pendingEmail()).toBe('sam@example.com');
});

describe('a confirmed email', () => {
  test('signing up writes nothing to the account until its email is confirmed', async () => {
    mockRecord = undefined;
    const order: string[] = [];
    const user = sam({
      uid: 'fresh',
      emailVerified: false,
      getIdToken: async () => {
        order.push('fresh token');
        return 'token';
      },
    });
    mockSetDoc.mockImplementation(async () => void order.push('record'));
    mockCreateUser.mockResolvedValue({ user });
    fakeAuth.currentUser = user;
    await firebaseAuth.signUp('sam@example.com', 'long enough', '2026-12-27T10:00:00.000Z');
    expect(await firebaseAuth.checkConfirmation()).toEqual({
      ok: false,
      error: 'email-not-confirmed',
    });
    expect(mockSetDoc).not.toHaveBeenCalled();

    user.emailVerified = true;
    expect(await firebaseAuth.checkConfirmation()).toEqual({ ok: true });
    expect(mockSetDoc).toHaveBeenCalledWith('users/fresh', {
      adultConfirmedAt: '2026-12-27T10:00:00.000Z',
    });
    // The rules go by the token, so the one that says it's confirmed has to come first.
    expect(order.slice(0, 2)).toEqual(['fresh token', 'record']);
    mockSetDoc.mockReset().mockResolvedValue(undefined);
  });

  test('a token from before the email was confirmed is replaced before the record is read', async () => {
    const getIdToken = jest.fn(async () => 'token');
    await signIn(
      sam({ uid: 'behind', getIdToken, getIdTokenResult: async () => ({ claims: {} }) }),
    );
    expect(getIdToken).toHaveBeenCalledWith(true);
    expect(firebaseAuth.user()?.id).toBe('behind');
  });

  test('a token that’s up to date is left alone, and one that can’t be read stops nothing', async () => {
    const getIdToken = jest.fn(async () => 'token');
    await signIn(sam({ uid: 'current', getIdToken }));
    expect(getIdToken).not.toHaveBeenCalled();
    await signIn(
      sam({ uid: 'offline', getIdTokenResult: () => Promise.reject(new Error('offline')) }),
    );
    expect(firebaseAuth.user()?.id).toBe('offline');
  });
});

test('logging out clears this phone at once, even when Firebase can’t be reached', async () => {
  await signIn(sam());
  let fail!: (error: Error) => void;
  mockSignOut.mockReturnValueOnce(new Promise((_, reject) => (fail = reject)));
  const leaving = logOut();
  expect(firebaseAuth.user()).toBeNull();
  expect(useReflectionsStore.getState().reflections).toEqual([]);
  fail(new Error('offline'));
  await expect(leaving).resolves.toBeUndefined();
});

test('deleting asks for a fresh log-in first, and deletes nothing until then', async () => {
  await signIn(sam({ metadata: { lastSignInTime: 'Mon, 01 Jan 2026 00:00:00 GMT' } }));
  expect(await deleteAccount()).toEqual({ ok: false, error: 'needs-recent-login' });
  expect(mockCallWorker).not.toHaveBeenCalled();
  expect(mockDeleteDoc).not.toHaveBeenCalled();
  expect(mockDeleteUser).not.toHaveBeenCalled();
  expect(useReflectionsStore.getState().reflections).not.toHaveLength(0);
});

test('deleting forgets the history, the session counts, the record and the account, then this phone', async () => {
  await signIn(sam());
  expect(await deleteAccount()).toEqual({ ok: true });
  expect(mockDeleteDoc).toHaveBeenCalledWith('users/u1/vault/key');
  expect(mockCallWorker).toHaveBeenCalledWith('/forget', {});
  expect(mockDeleteDoc).toHaveBeenCalledWith('users/u1');
  expect(mockDeleteUser).toHaveBeenCalled();
  expect(firebaseAuth.user()).toBeNull();
  expect(useReflectionsStore.getState().reflections).toEqual([]);
});

test('it counts as deleted only once the server and this phone have both finished', async () => {
  await signIn(sam());
  // Really saved, encrypted, before deleting.
  await new Promise((resolve) => setTimeout(resolve, 20));
  expect(await AsyncStorage.getItem('ngm.reflections')).not.toBeNull();
  let finish!: () => void;
  mockDeleteUser.mockReturnValueOnce(new Promise<void>((resolve) => (finish = resolve)));
  const deleting = deleteAccount();
  expect(deleteAccount()).toBe(deleting);
  await new Promise((resolve) => setTimeout(resolve, 20));
  expect(accountDeletion.now()).toBe('working');
  expect(firebaseAuth.user()).not.toBeNull();
  finish();
  await deleting;
  expect(accountDeletion.now()).toBe('deleted');
  expect(mockDeleteUser).toHaveBeenCalledTimes(1);
  for (const key of ['reflections', 'calls', 'feedback', 'plans', 'preferences', 'clearing']) {
    expect([key, await AsyncStorage.getItem(`ngm.${key}`)]).toEqual([key, null]);
  }
  accountDeletion.seen();
  expect(accountDeletion.now()).toBe('none');
});

describe('deleting on a bad connection', () => {
  const offline = { code: 'auth/network-request-failed' };
  beforeEach(() => jest.useFakeTimers({ doNotFake: ['setImmediate', 'nextTick'] }));
  afterEach(() => jest.useRealTimers());

  /** Runs to the end, skipping the waits between tries. */
  async function toTheEnd() {
    const deleting = deleteAccount();
    await jest.advanceTimersByTimeAsync(60_000);
    return deleting;
  }
  async function signInNow(user: FakeUser) {
    fakeAuth.currentUser = user;
    notify(user);
    await jest.advanceTimersByTimeAsync(1);
  }

  test('each step is tried again', async () => {
    await signInNow(sam());
    mockCallWorker
      .mockRejectedValueOnce(new TypeError('Network request failed'))
      .mockResolvedValueOnce(new Response('{}', { status: 500 }));
    mockDeleteDoc.mockRejectedValueOnce({ code: 'unavailable' });
    mockDeleteUser.mockRejectedValueOnce(offline).mockResolvedValue(undefined);
    expect(await toTheEnd()).toEqual({ ok: true });
    expect(mockCallWorker).toHaveBeenCalledTimes(3);
    // The history on every device goes after the Worker, and is tried again too, then the record.
    expect(mockDeleteDoc.mock.calls.map(([ref]) => ref)).toEqual([
      'users/u1/vault/key',
      'users/u1/vault/key',
      'users/u1',
    ]);
    expect(mockDeleteUser).toHaveBeenCalledTimes(2);
  });

  test.each([
    ['can’t be reached', () => Promise.reject(new TypeError('failed')), 'offline', 3],
    ['keeps failing', async () => new Response('{}', { status: 500 }), 'unknown', 3],
    ['refuses', async () => new Response('{}', { status: 403 }), 'unknown', 1],
    ['never answers', () => new Promise<Response>(() => {}), 'offline', 1],
  ])('if the AI Worker %s, nothing else is deleted', async (_what, answer, error, tries) => {
    await signInNow(sam());
    mockCallWorker.mockImplementation(answer);
    expect(await toTheEnd()).toEqual({ ok: false, error });
    expect(mockCallWorker).toHaveBeenCalledTimes(tries);
    expect(mockDeleteDoc).not.toHaveBeenCalled();
    expect(mockDeleteUser).not.toHaveBeenCalled();
    expect(useReflectionsStore.getState().reflections).not.toHaveLength(0);
    expect(accountDeletion.now()).toBe('none');
  });

  test('a record that never confirms doesn’t hang, and never says deleted', async () => {
    await signInNow(sam());
    mockDeleteDoc.mockReturnValue(new Promise<undefined>(() => {}));
    expect(await toTheEnd()).toEqual({ ok: false, error: 'delete-unfinished' });
    expect(mockDeleteUser).not.toHaveBeenCalled();
    expect(firebaseAuth.user()).not.toBeNull();
  });

  test('a sign-in that couldn’t be deleted keeps the phone, and deleting again finishes', async () => {
    await signInNow(sam());
    mockDeleteUser.mockRejectedValue(offline);
    expect(await toTheEnd()).toEqual({ ok: false, error: 'delete-unfinished' });
    expect(firebaseAuth.user()).not.toBeNull();
    expect(useReflectionsStore.getState().reflections).not.toHaveLength(0);

    mockDeleteUser.mockReset().mockResolvedValue(undefined);
    expect(await toTheEnd()).toEqual({ ok: true });
    expect(firebaseAuth.user()).toBeNull();
    expect(useReflectionsStore.getState().reflections).toEqual([]);
  });

  test('a try that worked, but whose answer got lost, counts as deleted', async () => {
    await signInNow(sam());
    mockDeleteUser
      .mockRejectedValueOnce(offline)
      .mockRejectedValueOnce({ code: 'auth/user-not-found' });
    expect(await toTheEnd()).toEqual({ ok: true });
  });

  test('a phone that can’t remove what’s saved says so, instead of saying it’s all gone', async () => {
    await signInNow(sam());
    const remove = jest.mocked(AsyncStorage.removeItem);
    const works = remove.getMockImplementation()!;
    remove.mockRejectedValue(new Error('disk'));
    try {
      expect(await toTheEnd()).toEqual({ ok: true });
      expect(accountDeletion.now()).toBe('phone-left');
      expect(await AsyncStorage.getItem('ngm.clearing')).toBe('1');
    } finally {
      remove.mockImplementation(works);
      accountDeletion.seen();
    }
  });
});

test('an account marked under 18 stays closed on a browser whose storage was cleared', async () => {
  mockRecord = { ageBlockedAt: '2026-12-27T00:00:00.000Z' };
  useOnboardingStore.getState().reset();
  await signIn(sam({ uid: 'young1' }));
  expect(firebaseAuth.user()).toMatchObject({ adultConfirmedAt: null, newAccount: false });
  expect(useOnboardingStore.getState().ageBlockedAt).toBe('2026-12-27T00:00:00.000Z');
  useOnboardingStore.getState().reset();
});

describe('a new account whose age step said under 18', () => {
  /** A Google account this sign-in just made, with no record yet. */
  const fresh = () =>
    sam({
      uid: 'new1',
      providerData: [{ providerId: 'google.com' }],
      metadata: {
        lastSignInTime: new Date().toUTCString(),
        creationTime: new Date().toUTCString(),
      },
    });

  test('counts as new only when Firestore says there’s no record, and it was just made', async () => {
    mockRecord = undefined;
    await signIn(fresh());
    expect(firebaseAuth.user()?.newAccount).toBe(true);

    mockRecord = { adultConfirmedAt: '2026-01-01T00:00:00.000Z' };
    await signIn(fresh());
    expect(firebaseAuth.user()?.newAccount).toBe(false);

    mockRecord = undefined;
    await signIn(sam({ uid: 'old1', metadata: { creationTime: 'Mon, 01 Jan 2024 00:00:00 GMT' } }));
    expect(firebaseAuth.user()?.newAccount).toBe(false);
  });

  test('is deleted with the current sign-in, and signed out', async () => {
    mockRecord = undefined;
    await signIn(fresh());
    expect(await firebaseAuth.discardNewAccount()).toBe('deleted');
    expect(mockDeleteUser).toHaveBeenCalledTimes(1);
    expect(mockReauthenticate).not.toHaveBeenCalled();
    expect(mockSignOut).toHaveBeenCalled();
    expect(firebaseAuth.user()).toBeNull();
    // Nothing was ever written for it.
    expect(mockSetDoc).not.toHaveBeenCalled();
  });

  test('asks Google again once if Firebase wants a fresh sign-in, then deletes it', async () => {
    mockRecord = undefined;
    await signIn(fresh());
    mockDeleteUser.mockRejectedValueOnce({ code: 'auth/requires-recent-login' });
    expect(await firebaseAuth.discardNewAccount()).toBe('deleted');
    expect(mockReauthenticate).toHaveBeenCalledTimes(1);
    expect(mockDeleteUser).toHaveBeenCalledTimes(2);
    expect(firebaseAuth.user()).toBeNull();
  });

  test('that still can’t be deleted says so, is signed out anyway, and logs only the kind', async () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    mockRecord = undefined;
    await signIn(fresh());
    mockDeleteUser
      .mockRejectedValueOnce({ code: 'auth/requires-recent-login' })
      .mockRejectedValueOnce({ code: 'auth/requires-recent-login' });
    expect(await firebaseAuth.discardNewAccount()).toBe('not-deleted');
    expect(mockReauthenticate).toHaveBeenCalledTimes(1);
    expect(mockDeleteUser).toHaveBeenCalledTimes(2);
    expect(mockSignOut).toHaveBeenCalled();
    expect(firebaseAuth.user()).toBeNull();
    expect(warn).toHaveBeenCalledWith(
      JSON.stringify({ what: 'new account not deleted', problem: 'needs-recent-login' }),
    );
    // Its record says so, so signing in again with cleared storage finds the app closed.
    expect(mockSetDoc).toHaveBeenCalledWith(
      'users/new1',
      { ageBlockedAt: expect.any(String) },
      { merge: true },
    );
    warn.mockRestore();
  });

  test('a Google window closed instead of signing in again leaves it, signed out', async () => {
    mockRecord = undefined;
    await signIn(fresh());
    mockDeleteUser.mockRejectedValueOnce({ code: 'auth/requires-recent-login' });
    mockReauthenticate.mockResolvedValueOnce('cancelled');
    jest.spyOn(console, 'warn').mockImplementation(() => {});
    expect(await firebaseAuth.discardNewAccount()).toBe('not-deleted');
    expect(mockDeleteUser).toHaveBeenCalledTimes(1);
    expect(firebaseAuth.user()).toBeNull();
  });

  test('an established account is never deleted this way', async () => {
    await signIn(sam());
    expect(firebaseAuth.user()?.newAccount).toBe(false);
    expect(await firebaseAuth.discardNewAccount()).toBe('not-deleted');
    expect(mockDeleteUser).not.toHaveBeenCalled();
    expect(firebaseAuth.user()).toBeNull();
  });
});

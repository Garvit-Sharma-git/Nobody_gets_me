import { deleteAccount, logOut } from '@/composition/auth';
import { useReflectionsStore } from '@/composition/stores';
import { sampleReflections } from '@/domain/cards/samples';
import { firebaseAuth } from '@/infrastructure/auth/firebase-auth';

/** Real accounts, against a stand-in for Firebase that can fail in the ways a phone sees. */
type FakeUser = {
  uid: string;
  email: string;
  emailVerified: boolean;
  providerData: { providerId: string }[];
  metadata: { lastSignInTime?: string };
};

let notify: (user: FakeUser | null) => void;
const fakeAuth: { currentUser: FakeUser | null } = { currentUser: null };

jest.mock('@/infrastructure/backend/firebase', () => ({
  requireFirebase: () => ({ auth: fakeAuth, db: {} }),
}));
jest.mock('@/infrastructure/backend/env', () => ({
  ...jest.requireActual('@/infrastructure/backend/env'),
  isFirebaseConfigured: true,
}));
jest.mock('@/infrastructure/auth/google-credential', () => ({
  googleSignIn: jest.fn(),
  forgetGoogle: jest.fn(async () => undefined),
}));
const mockCallWorker = jest.fn(async (..._args: unknown[]) => new Response('{}'));
jest.mock('@/infrastructure/ai/remote-engine', () => ({
  callWorker: (...args: unknown[]) => mockCallWorker(...args),
}));
const mockSignOut = jest.fn();
const mockDeleteUser = jest.fn();
jest.mock('firebase/auth', () => ({
  onAuthStateChanged: (_auth: unknown, listener: (user: FakeUser | null) => void) => {
    notify = listener;
  },
  signOut: () => mockSignOut(),
  deleteUser: (user: FakeUser) => mockDeleteUser(user),
  createUserWithEmailAndPassword: jest.fn(),
  reload: jest.fn(),
  sendEmailVerification: jest.fn(),
  sendPasswordResetEmail: jest.fn(),
  signInWithEmailAndPassword: jest.fn(),
}));
const mockDeleteDoc = jest.fn(async (_ref: string) => undefined);
jest.mock('firebase/firestore', () => ({
  doc: (_db: unknown, ...path: string[]) => path.join('/'),
  getDoc: async () => ({ data: () => ({ adultConfirmedAt: '2026-01-01T00:00:00.000Z' }) }),
  setDoc: jest.fn(),
  deleteDoc: (ref: string) => mockDeleteDoc(ref),
}));

const sam = (changes: Partial<FakeUser> = {}): FakeUser => ({
  uid: 'u1',
  email: 'sam@example.com',
  emailVerified: true,
  providerData: [{ providerId: 'password' }],
  metadata: { lastSignInTime: new Date().toUTCString() },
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
  });
});

test('an email that isn’t confirmed yet isn’t signed in, but is waiting', async () => {
  await signIn(sam({ emailVerified: false }));
  expect(firebaseAuth.user()).toBeNull();
  expect(firebaseAuth.pendingEmail()).toBe('sam@example.com');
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

test('deleting forgets the session counts, the record and the account, then this phone', async () => {
  await signIn(sam());
  expect(await deleteAccount()).toEqual({ ok: true });
  expect(mockCallWorker).toHaveBeenCalledWith('/forget', {});
  expect(mockDeleteDoc).toHaveBeenCalledWith('users/u1');
  expect(mockDeleteUser).toHaveBeenCalled();
  expect(firebaseAuth.user()).toBeNull();
  expect(useReflectionsStore.getState().reflections).toEqual([]);
});

test('an account that couldn’t be deleted keeps everything', async () => {
  await signIn(sam());
  mockDeleteUser.mockRejectedValueOnce({ code: 'auth/network-request-failed' });
  expect(await deleteAccount()).toEqual({ ok: false, error: 'offline' });
  expect(firebaseAuth.user()).not.toBeNull();
  expect(useReflectionsStore.getState().reflections).not.toHaveLength(0);
});

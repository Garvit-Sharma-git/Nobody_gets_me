import { deleteAccount, logOut } from '@/composition/auth';
import { useReflectionsStore } from '@/composition/stores';
import { sampleReflections } from '@/domain/cards/samples';
import { supabaseAuth } from '@/infrastructure/auth/supabase-auth';

/** Real accounts, against a stand-in for Supabase that can fail in the ways a phone sees. */
const mockAuth = {
  onAuthStateChange: jest.fn(),
  getSession: jest.fn(),
  signOut: jest.fn(),
  verifyOtp: jest.fn(),
  updateUser: jest.fn(),
  exchangeCodeForSession: jest.fn(),
};
const mockInvoke = jest.fn();
jest.mock('@/infrastructure/backend/supabase', () => ({
  requireSupabase: () => ({ auth: mockAuth, functions: { invoke: mockInvoke } }),
}));
jest.mock('@/infrastructure/backend/env', () => ({
  ...jest.requireActual('@/infrastructure/backend/env'),
  isSupabaseConfigured: true,
}));

jest.mock('expo-linking', () => ({
  createURL: (path: string) => `nobodygetsme://${path}`,
  parse: (url: string) => ({ queryParams: Object.fromEntries(new URL(url).searchParams) }),
}));

const session = { user: { id: 'u1', email: 'sam@example.com', user_metadata: {} } };
const offline = { name: 'AuthRetryableFetchError', status: 0 };
let notify: (event: string, next: typeof session | null) => void;

beforeAll(async () => {
  mockAuth.onAuthStateChange.mockImplementation((listener) => {
    notify = listener;
  });
  // The saved session can't be read: the app still opens, signed out.
  mockAuth.getSession.mockRejectedValueOnce(new Error('keystore'));
  await supabaseAuth.load();
});

beforeEach(() => {
  mockAuth.getSession.mockResolvedValue({ data: { session } });
  mockAuth.signOut.mockResolvedValue({ error: null });
});

test('opens signed out when the saved session can’t be read', () => {
  expect(supabaseAuth.loaded()).toBe(true);
  expect(supabaseAuth.user()).toBeNull();
});

test('logging out clears this phone at once, even when the server can’t be reached', async () => {
  notify('SIGNED_IN', session);
  useReflectionsStore.setState({ reflections: sampleReflections() });
  let fail!: (error: Error) => void;
  mockAuth.signOut.mockReturnValueOnce(new Promise((_, reject) => (fail = reject)));
  const leaving = logOut();
  expect(supabaseAuth.user()).toBeNull();
  expect(useReflectionsStore.getState().reflections).toEqual([]);
  fail(new Error('offline'));
  await expect(leaving).resolves.toBeUndefined();
});

test('a deleted account clears this phone even if signing out then fails', async () => {
  notify('SIGNED_IN', session);
  useReflectionsStore.setState({ reflections: sampleReflections() });
  mockInvoke.mockResolvedValueOnce({ error: null });
  mockAuth.signOut.mockRejectedValueOnce(new Error('offline'));
  expect(await deleteAccount()).toEqual({ ok: true });
  expect(supabaseAuth.user()).toBeNull();
  expect(useReflectionsStore.getState().reflections).toEqual([]);
});

test('an account that couldn’t be deleted keeps everything', async () => {
  notify('SIGNED_IN', session);
  useReflectionsStore.setState({ reflections: sampleReflections() });
  mockInvoke.mockResolvedValueOnce({ error: { name: 'FunctionsFetchError' } });
  expect(await deleteAccount()).toEqual({ ok: false, error: 'offline' });
  expect(useReflectionsStore.getState().reflections).not.toHaveLength(0);
  expect(supabaseAuth.user()).not.toBeNull();
});

test('a new password that didn’t save can be retried with the same code', async () => {
  notify('SIGNED_OUT', null);
  mockAuth.verifyOtp.mockImplementation(async () => {
    // Supabase signs the person in as soon as the code is right.
    notify('SIGNED_IN', session);
    return { error: null };
  });
  mockAuth.updateUser.mockResolvedValueOnce({ error: offline });
  const reset = () => supabaseAuth.resetPassword('sam@example.com', '123456', 'a-new-password');
  expect(await reset()).toEqual({ ok: false, error: 'offline' });
  // Still on the reset screen, where the problem shows.
  expect(supabaseAuth.user()).toBeNull();

  mockAuth.updateUser.mockResolvedValueOnce({ error: { code: 'same_password', status: 422 } });
  expect(await reset()).toEqual({ ok: true });
  expect(mockAuth.verifyOtp).toHaveBeenCalledTimes(1);
  expect(supabaseAuth.user()?.id).toBe('u1');
});

test('a Google code that couldn’t be swapped offline is tried again, and then only once', async () => {
  const url = 'nobodygetsme://auth/callback?code=abc';
  mockAuth.exchangeCodeForSession.mockResolvedValueOnce({ error: offline });
  expect(await supabaseAuth.completeRedirect(url)).toEqual({ ok: false, error: 'offline' });
  mockAuth.exchangeCodeForSession.mockResolvedValue({ error: null });
  await Promise.all([supabaseAuth.completeRedirect(url), supabaseAuth.completeRedirect(url)]);
  expect(mockAuth.exchangeCodeForSession).toHaveBeenCalledTimes(2);
});

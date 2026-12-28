import { createPlusRequest } from '@/application/plans/plus-request';
import type { AccountRecord, AccountRecordChanges } from '@/application/ports/account-record';
import type { AuthUser } from '@/application/ports/auth';
import type { PlusRequestState } from '@/application/ports/state';
import { CLEARED_SETUP, storedChanges } from '@/infrastructure/auth/account-setup';
import { create } from 'zustand';

const at = '2026-12-29T10:00:00.000Z';
const sam: AuthUser = {
  id: 'u1',
  email: 'sam@example.com',
  adultConfirmedAt: at,
  ageBlockedAt: null,
  setup: null,
  newAccount: true,
};

function setUp({ signedIn = false, failing = false } = {}) {
  const saved: AccountRecordChanges[] = [];
  const account: AccountRecord = {
    save: async (changes) => {
      if (failing) {
        throw new Error('offline');
      }
      saved.push(changes);
    },
    clearSetup: async () => {},
  };
  const store = create<PlusRequestState>()((set) => ({
    pendingAt: null,
    ask: (when) => set((state) => ({ pendingAt: state.pendingAt ?? when })),
    clear: () => set({ pendingAt: null }),
  }));
  let user: AuthUser | null = signedIn ? sam : null;
  const request = createPlusRequest({
    store,
    account,
    user: () => user,
    now: () => new Date(at),
  });
  return { request, store, saved, signIn: () => (user = sam) };
}

describe('asking for Plus from the website', () => {
  test('signed in, the account keeps when they asked, and nothing waits on the phone', async () => {
    const { request, store, saved } = setUp({ signedIn: true });
    expect(await request.ask()).toBe(true);
    expect(saved).toEqual([{ plusRequestedAt: at }]);
    expect(store.getState().pendingAt).toBeNull();
  });

  test('before an account, it waits on the phone and goes once they sign up', async () => {
    const { request, store, saved, signIn } = setUp();
    expect(await request.ask()).toBe(false);
    expect(saved).toEqual([]);
    expect(store.getState().pendingAt).toBe(at);
    signIn();
    expect(await request.deliver()).toBe(true);
    expect(saved).toEqual([{ plusRequestedAt: at }]);
    expect(store.getState().pendingAt).toBeNull();
    // Nothing waiting, nothing written again.
    expect(await request.deliver()).toBe(true);
    expect(saved).toHaveLength(1);
  });

  test('a failed write keeps it waiting for next time', async () => {
    const { request, store } = setUp({ signedIn: true, failing: true });
    expect(await request.ask()).toBe(false);
    expect(store.getState().pendingAt).toBe(at);
  });

  test('stored under its own field, and Delete everything forgets it', () => {
    expect(storedChanges({ plusRequestedAt: at })).toEqual({ plusRequestedAt: at });
    expect(CLEARED_SETUP.plusRequestedAt).toBeNull();
  });
});

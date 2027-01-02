import {
  accountsFor,
  type AdminAccount,
  type AdminOverview,
  ago,
  dayOf,
  signInLabel,
} from '@/domain/admin/overview';
import { demoAdmin, workerAdmin } from '@/infrastructure/admin/worker-admin';

/** The owner's list of accounts, as the app asks for it and reads it, with the network replaced. */
let mockSignedIn = true;
jest.mock('@/infrastructure/backend/firebase', () => ({
  requireFirebase: () => ({
    auth: { currentUser: mockSignedIn ? { getIdToken: async () => 'token' } : null },
    db: {},
  }),
}));
jest.mock('@/infrastructure/backend/env', () => ({
  ...jest.requireActual('@/infrastructure/backend/env'),
  env: { ...jest.requireActual('@/infrastructure/backend/env').env, aiUrl: 'https://worker.test' },
}));

const fetchMock = jest.fn();
beforeEach(() => {
  mockSignedIn = true;
  fetchMock.mockReset();
  global.fetch = fetchMock as unknown as typeof fetch;
});

const answer = (body: unknown, status = 200) =>
  ({ ok: status < 400, status, json: async () => body }) as Response;

const NOW = Date.parse('2027-01-02T12:00:00.000Z');
const DAY = 86_400_000;
const account = (changes: Partial<AdminAccount> = {}): AdminAccount => ({
  email: 'someone@private.example',
  emailConfirmed: true,
  signInWith: ['password'],
  disabled: false,
  createdAt: '2026-12-29T06:00:00.000Z',
  lastSignInAt: '2026-12-29T06:00:00.000Z',
  lastActiveAt: new Date(NOW - 3_600_000).toISOString(),
  age: 'adult',
  onboarded: true,
  plusRequestedAt: null,
  plan: 'free',
  sessionsUsed: 0,
  ...changes,
});
const overview = (accounts: AdminAccount[]): AdminOverview => ({
  asOf: new Date(NOW).toISOString(),
  complete: true,
  totals: {
    accounts: accounts.length,
    active: { day: 0, week: 0, month: 0 },
    onboarded: 0,
    plusRequests: 0,
    subscribers: 0,
  },
  accounts,
});

describe('asking the AI Worker for the accounts', () => {
  test('it asks as the signed-in person, and sends nothing else', async () => {
    fetchMock.mockResolvedValue(answer(overview([account()])));
    const result = await workerAdmin.load();
    expect(result).toEqual({ kind: 'ok', overview: overview([account()]) });
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe('https://worker.test/admin/accounts');
    expect(init.method).toBe('POST');
    expect(init.headers.authorization).toBe('Bearer token');
    expect(init.body).toBe('{}');
  });

  test.each([404, 401, 403])('a %s means this person is no admin', async (status) => {
    fetchMock.mockResolvedValue(answer({ error: { code: 'not_found' } }, status));
    expect(await workerAdmin.load()).toEqual({ kind: 'not-admin' });
  });

  test('nobody signed in is no admin, and nothing is asked', async () => {
    mockSignedIn = false;
    expect(await workerAdmin.load()).toEqual({ kind: 'not-admin' });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  test('a server with no key says so, and any other failure can be tried again', async () => {
    fetchMock.mockResolvedValueOnce(answer({ error: { code: 'admin_not_set_up' } }, 503));
    expect(await workerAdmin.load()).toEqual({ kind: 'not-set-up' });
    fetchMock.mockResolvedValueOnce(answer({ error: { code: 'admin_unavailable' } }, 502));
    expect(await workerAdmin.load()).toEqual({ kind: 'unavailable' });
    fetchMock.mockResolvedValueOnce(answer({ error: { code: 'slow_down' } }, 429));
    expect(await workerAdmin.load()).toEqual({ kind: 'unavailable' });
  });

  test('an answer out of shape is never shown', async () => {
    fetchMock.mockResolvedValue(answer({ accounts: [{ email: 1 }] }));
    expect(await workerAdmin.load()).toEqual({ kind: 'unavailable' });
  });

  test('the demo has no admin', async () => {
    expect(await demoAdmin.load()).toEqual({ kind: 'not-admin' });
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe('the four views of the list', () => {
  const recent = account({ email: 'recent@private.example' });
  const old = account({
    email: 'old@private.example',
    lastActiveAt: new Date(NOW - 8 * DAY).toISOString(),
    plusRequestedAt: '2026-12-30T10:00:00.000Z',
  });
  const never = account({ email: 'never@private.example', lastActiveAt: null, plan: 'plus' });
  const all = overview([recent, old, never]);
  const emails = (accounts: AdminAccount[]) => accounts.map((item) => item.email);

  test('all, active within a week, asked for Plus, and on Plus', () => {
    expect(emails(accountsFor(all, 'all', NOW))).toHaveLength(3);
    expect(emails(accountsFor(all, 'active', NOW))).toEqual(['recent@private.example']);
    expect(emails(accountsFor(all, 'plus-requests', NOW))).toEqual(['old@private.example']);
    expect(emails(accountsFor(all, 'subscribers', NOW))).toEqual(['never@private.example']);
  });
});

describe('the words on a row', () => {
  test('how long ago', () => {
    expect(ago(null, NOW)).toBe('never');
    expect(ago('not a time', NOW)).toBe('never');
    expect(ago(new Date(NOW - 30_000).toISOString(), NOW)).toBe('just now');
    expect(ago(new Date(NOW - 5 * 60_000).toISOString(), NOW)).toBe('5 minutes ago');
    expect(ago(new Date(NOW - 3_600_000).toISOString(), NOW)).toBe('1 hour ago');
    expect(ago(new Date(NOW - 5 * 3_600_000).toISOString(), NOW)).toBe('5 hours ago');
    expect(ago(new Date(NOW - DAY).toISOString(), NOW)).toBe('1 day ago');
    expect(ago(new Date(NOW - 12 * DAY).toISOString(), NOW)).toBe('12 days ago');
    // A clock a little behind the server's never reads as the future.
    expect(ago(new Date(NOW + 60_000).toISOString(), NOW)).toBe('just now');
  });

  test('a day, the same wherever the page is opened', () => {
    expect(dayOf('2026-12-29T23:30:00.000Z')).toBe('Dec 29, 2026');
    expect(dayOf(null)).toBe('unknown');
  });

  test('how they sign in', () => {
    expect(signInLabel(account())).toBe('Email');
    expect(signInLabel(account({ signInWith: ['google.com', 'password'] }))).toBe(
      'Google and Email',
    );
    expect(signInLabel(account({ signInWith: [] }))).toBe('Unknown');
  });
});

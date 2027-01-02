/**
 * The owner's admin page, with the AI Worker's answer stood in for: what an admin sees, and that
 * anyone else sees a page that isn't there.
 */
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Stack } from 'expo-router';
import { fireEvent, renderRouter, screen } from 'expo-router/testing-library';

import AdminScreen from '@/app/admin';
import { adminAccounts, type AdminAnswer } from '@/composition/admin';
import type { AdminAccount } from '@/domain/admin/overview';

const HOUR = 3_600_000;
const DAY = 24 * HOUR;

const account = (changes: Partial<AdminAccount>): AdminAccount => ({
  email: 'someone@private.example',
  emailConfirmed: true,
  signInWith: ['password'],
  disabled: false,
  createdAt: '2026-12-29T06:00:00.000Z',
  lastSignInAt: '2026-12-29T06:00:00.000Z',
  lastActiveAt: new Date(Date.now() - HOUR).toISOString(),
  age: 'adult',
  onboarded: true,
  plusRequestedAt: null,
  plan: 'free',
  sessionsUsed: 1,
  ...changes,
});

const listed: AdminAnswer = {
  kind: 'ok',
  overview: {
    asOf: new Date().toISOString(),
    complete: true,
    totals: {
      accounts: 2,
      active: { day: 1, week: 1, month: 2 },
      onboarded: 1,
      plusRequests: 1,
      subscribers: 0,
    },
    accounts: [
      account({ email: 'recent@private.example', signInWith: ['google.com'] }),
      account({
        email: 'asked@private.example',
        lastActiveAt: new Date(Date.now() - 12 * DAY).toISOString(),
        plusRequestedAt: '2026-12-30T10:00:00.000Z',
        onboarded: false,
        emailConfirmed: false,
      }),
    ],
  },
};

let load: jest.SpyInstance;
afterEach(() => load.mockRestore());

async function open(answer: AdminAnswer) {
  load = jest.spyOn(adminAccounts, 'load').mockResolvedValue(answer);
  const client = new QueryClient();
  await renderRouter(
    {
      _layout: () => (
        <QueryClientProvider client={client}>
          <Stack screenOptions={{ headerShown: false }} />
        </QueryClientProvider>
      ),
      index: () => null,
      admin: AdminScreen,
    },
    { initialUrl: '/admin' },
  );
}

test('an admin sees the totals and every account', async () => {
  await open(listed);
  expect(await screen.findByText('Accounts')).toBeOnTheScreen();
  expect(await screen.findByText('recent@private.example')).toBeOnTheScreen();
  expect(screen.getByLabelText('Accounts: 2')).toBeOnTheScreen();
  expect(screen.getByLabelText('Active this week: 1')).toBeOnTheScreen();
  expect(screen.getByLabelText('Asked for Plus: 1')).toBeOnTheScreen();
  expect(screen.getByLabelText('Subscribers: 0')).toBeOnTheScreen();
  expect(screen.getAllByTestId('admin-account')).toHaveLength(2);
  expect(screen.getByText(/Active 1 hour ago · Joined Dec 29, 2026 · Google/)).toBeOnTheScreen();
  expect(
    screen.getByText(
      'Asked for Plus Dec 30, 2026 · 1 session used · Email not confirmed · Onboarding not finished',
    ),
  ).toBeOnTheScreen();
});

test('the four views narrow the list', async () => {
  await open(listed);
  await screen.findByText('recent@private.example');

  await fireEvent.press(screen.getByTestId('admin-filter-active'));
  expect(screen.getAllByTestId('admin-account')).toHaveLength(1);
  expect(screen.getByText('recent@private.example')).toBeOnTheScreen();

  await fireEvent.press(screen.getByTestId('admin-filter-plus-requests'));
  expect(screen.getAllByTestId('admin-account')).toHaveLength(1);
  expect(screen.getByText('asked@private.example')).toBeOnTheScreen();

  await fireEvent.press(screen.getByTestId('admin-filter-subscribers'));
  expect(screen.queryByTestId('admin-account')).toBeNull();
  expect(screen.getByTestId('admin-empty')).toHaveTextContent(/No subscribers yet/);
});

test('Refresh asks again', async () => {
  await open(listed);
  await screen.findByText('recent@private.example');
  expect(load).toHaveBeenCalledTimes(1);
  await fireEvent.press(screen.getByTestId('admin-refresh'));
  await screen.findByText('recent@private.example');
  expect(load).toHaveBeenCalledTimes(2);
});

test('anyone else sees a page that isn’t there, with no way to ask again', async () => {
  await open({ kind: 'not-admin' });
  expect(await screen.findByText('Nothing here')).toBeOnTheScreen();
  expect(screen.getByText('This page doesn’t exist.')).toBeOnTheScreen();
  expect(screen.queryByText('Accounts')).toBeNull();
  expect(screen.queryByTestId('admin-refresh')).toBeNull();
  expect(screen.getByTestId('admin-home')).toBeOnTheScreen();
});

test.each([
  ['not-set-up', 'The server has no key to read the accounts with yet.'],
  ['unavailable', 'Couldn’t read the accounts right now.'],
] as const)('an admin is told when it’s %s, and can try again', async (kind, words) => {
  await open({ kind });
  expect(await screen.findByText(words)).toBeOnTheScreen();
  expect(screen.getByTestId('admin-refresh')).toBeOnTheScreen();
  expect(screen.queryByTestId('admin-account')).toBeNull();
});

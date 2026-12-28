import { readFileSync } from 'node:fs';

import { expect, type Page, test } from '@playwright/test';

/**
 * The first-time journey in a real browser, with real clicks and typing: the hook, age, the
 * exercise, signing up, the six onboarding steps, the first chat and its starter prompts, Settings,
 * the free-session limit, and every way toward plans while they're off. The demo sign-in stands in
 * for Firebase, so no real Google or email is used.
 */

/** Console errors and uncaught exceptions, for the page each test opens. */
function watchErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error') {
      errors.push(message.text());
    }
  });
  page.on('pageerror', (error) => errors.push(error.message));
  return errors;
}

/** Taps once the screen has settled: each step ignores taps for its first half second. */
async function tap(page: Page, testId: string) {
  const target = shown(page, testId);
  await target.waitFor({ state: 'visible' });
  await page.waitForTimeout(600);
  await target.click();
}

async function type(page: Page, testId: string, text: string) {
  const field = page.getByTestId(testId).first();
  await field.waitFor({ state: 'visible' });
  await field.fill(text);
}

/** The one on screen, when a screen behind it has the same. */
const shown = (page: Page, testId: string) =>
  page.locator(`[data-testid="${testId}"] >> visible=true`).first();

const step = (page: Page, label: string) => page.getByRole('progressbar', { name: label });

/** The hook, the age step as someone born in June 2001, the exercise, and the sign-up screen. */
async function toSignUp(page: Page) {
  await page.goto('/');
  await expect(page.getByText('A hundred theories.')).toBeVisible();
  await tap(page, 'auth-create');
  await expect(page.getByText('When were you born?')).toBeVisible();
  await tap(page, 'age-month-6');
  await type(page, 'age-year', '2001');
  await tap(page, 'age-continue');
  await expect(page.getByText('What do you actually know?')).toBeVisible();
}

/** Consent, interests, support, the example card, the evening call and the last step, as a new account. */
async function throughOnboarding(page: Page) {
  await expect(page.getByText('A space to figure things out.')).toBeVisible();
  await expect(step(page, 'Step 1 of 6: Consent')).toBeVisible();
  await tap(page, 'promise-accept');

  await expect(page.getByText('What tends to get stuck in your head?')).toBeVisible();
  await expect(step(page, 'Step 2 of 6: Interests')).toBeVisible();
  await tap(page, 'interest-work');
  await tap(page, 'interest-dating');
  await expect(
    page.getByText('Your experience will start with what matters to you.'),
  ).toBeVisible();
  await tap(page, 'preferences-done');

  await expect(page.getByText('When something is bothering you, what helps most?')).toBeVisible();
  await expect(step(page, 'Step 3 of 6: Support')).toBeVisible();
  await tap(page, 'support-understand');
  await tap(page, 'support-done');

  await expect(page.getByText('Imagine seeing things this clearly.')).toBeVisible();
  await expect(step(page, 'Step 4 of 6: Your Card')).toBeVisible();
  await expect(page.getByText('EXAMPLE CLARITY CARD')).toBeVisible();
  await expect(page.getByText('Overlooked in a group project')).toBeVisible();
  await tap(page, 'explain-what-i-may-be-assuming');
  await expect(page.getByText('Something you think may be happening')).toBeVisible();
  await tap(page, 'preview-continue');

  // The evening call is offered and left off: a browser can't ring.
  await expect(page.getByText('A call in the evening?')).toBeVisible();
  await expect(step(page, 'Step 5 of 6: Evening')).toBeVisible();
  await tap(page, 'evening-skip');

  await expect(page.getByText('Your first session starts here.')).toBeVisible();
  await expect(step(page, 'Step 6 of 6: Start')).toBeVisible();
  await expect(page).toHaveURL(/\/onboarding\/ready$/);
  await expect(page.getByText(/Plus|Unlock|Upgrade/)).toHaveCount(0);
}

test('a new email account: exercise, sign-up, six steps, first chat and starter prompts', async ({
  page,
}) => {
  const errors = watchErrors(page);
  await toSignUp(page);

  // The exercise: a guess, then the fact, one explanation at a time.
  await tap(page, 'exercise-ignoring');
  await expect(page.getByText('That’s an assumption.')).toBeVisible();
  await tap(page, 'exercise-no-reply');
  await expect(page.getByText('That’s a fact.')).toBeVisible();
  await expect(page.getByText('That’s an assumption.')).toHaveCount(0);
  await expect(
    page.getByText('Knowing the difference is the first step toward clarity.'),
  ).toBeVisible();
  await tap(page, 'exercise-continue');

  await expect(page.getByText('Let’s make this yours.')).toBeVisible();
  await tap(page, 'sign-up-with-email');
  await type(page, 'sign-up-email', 'browser@example.com');
  await type(page, 'sign-up-password', 'a-good-password');
  await tap(page, 'sign-up-submit');

  await throughOnboarding(page);
  await tap(page, 'ready-start');

  // A new, empty session, opened in the words for what helps most.
  await expect(page).toHaveURL(/\/chat(\?|$)/);
  await expect(
    page.getByText('What happened, and what part of it is bothering you most?'),
  ).toBeVisible();
  const prompts = page.getByTestId(/^starter-\d$/);
  await expect(prompts).toHaveCount(3);
  await expect(prompts.nth(0)).toHaveText(
    'Something happened at work or school and I’m not sure how to respond.',
  );
  await expect(prompts.nth(1)).toHaveText(
    'I’m getting mixed signals and don’t know what to make of them.',
  );
  // Two rows at most.
  const tops = new Set<number>();
  for (const box of await Promise.all([0, 1, 2].map((index) => prompts.nth(index).boundingBox()))) {
    tops.add(Math.round(box?.y ?? 0));
  }
  expect(tops.size).toBeLessThanOrEqual(2);

  // A tap puts the words in the box, focused, with the cursor at the end. Nothing is sent.
  await tap(page, 'starter-1');
  const input = page.getByTestId('chat-input');
  await expect(input).toHaveValue('I’m getting mixed signals and don’t know what to make of them.');
  await expect(input).toBeFocused();
  const cursor = await input.evaluate((element) => [
    (element as HTMLTextAreaElement).selectionStart,
    (element as HTMLTextAreaElement).value.length,
  ]);
  expect(cursor[0]).toBe(cursor[1]);
  await expect(page.getByText('Read', { exact: true })).toHaveCount(0);

  // Typing puts the prompts away for the rest of this chat.
  await input.fill('');
  await input.pressSequentially('S');
  await expect(page.getByTestId('starter-prompts')).toHaveCount(0);
  await input.fill('');
  await expect(page.getByTestId('starter-prompts')).toHaveCount(0);

  expect(errors).toEqual([]);
});

test('a new Google account, and a returning one that goes straight in after logging out', async ({
  page,
}) => {
  const errors = watchErrors(page);
  await toSignUp(page);
  await tap(page, 'exercise-skip');
  await tap(page, 'continue-google');
  await throughOnboarding(page);
  await tap(page, 'ready-home');
  await expect(shown(page, 'start-session')).toBeVisible();

  // Settings → Log out (two taps), then log in with Google again.
  await page.goto('/settings');
  await tap(page, 'log-out');
  await tap(page, 'log-out');
  await expect(page.getByText('A hundred theories.')).toBeVisible();
  await tap(page, 'auth-log-in');
  await tap(page, 'continue-google');
  await expect(shown(page, 'start-session')).toBeVisible();
  await expect(page).toHaveURL(/\/$/);

  // A link into onboarding, now it's finished, goes to the app.
  await page.goto('/onboarding/support');
  await expect(shown(page, 'start-session')).toBeVisible();
  expect(errors).toEqual([]);
});

test('your starting point can be changed and saved in Settings', async ({ page }) => {
  const errors = watchErrors(page);
  await toSignUp(page);
  await tap(page, 'exercise-skip');
  await tap(page, 'continue-google');
  await throughOnboarding(page);
  await tap(page, 'ready-home');

  await page.goto('/settings');
  await expect(page.getByText('YOUR STARTING POINT')).toBeVisible();
  await expect(page.getByTestId('plan-free-info')).toBeVisible();
  await expect(page.getByTestId('open-plans')).toHaveCount(0);
  await tap(page, 'open-support');
  await expect(page.getByText('Your starting point', { exact: true })).toBeVisible();
  await tap(page, 'support-wording');
  await tap(page, 'interest-work');
  await tap(page, 'personalize-save');
  await expect(page.getByTestId('preferences-saved')).toBeVisible();
  await tap(page, 'personalize-done');
  await expect(page.getByLabel('What helps most. Help me find the right words')).toBeVisible();
  expect(errors).toEqual([]);
});

test('under 18 is turned away, and no address, refresh or going back gets past it', async ({
  page,
}) => {
  const errors = watchErrors(page);
  await page.goto('/');
  await tap(page, 'auth-create');
  await tap(page, 'age-month-2');
  await type(page, 'age-year', String(new Date().getFullYear() - 15));
  await tap(page, 'age-continue');
  await expect(page.getByText('Come back at 18')).toBeVisible();
  await expect(page).toHaveURL(/\/not-for-you$/);

  for (const address of ['/auth/sign-up', '/auth/try', '/onboarding', '/chat', '/settings']) {
    await page.goto(address);
    await expect(page.getByText('Come back at 18')).toBeVisible();
  }
  await page.reload();
  await expect(page.getByText('Come back at 18')).toBeVisible();
  await page.goBack();
  await expect(page.getByText('Come back at 18')).toBeVisible();
  expect(errors).toEqual([]);
});

test('someone turning 18 this month gets in from their birthday, not before', async ({ page }) => {
  const errors = watchErrors(page);
  await page.clock.setSystemTime(new Date(2026, 11, 20, 12));
  await page.goto('/');
  await tap(page, 'auth-create');
  await tap(page, 'age-month-12');
  await type(page, 'age-year', '2008');
  await type(page, 'age-day', '20');
  await tap(page, 'age-continue');
  await expect(page.getByText('What do you actually know?')).toBeVisible();

  await page.evaluate(() => localStorage.clear());
  await page.goto('/');
  await tap(page, 'auth-create');
  await tap(page, 'age-month-12');
  await type(page, 'age-year', '2008');
  await type(page, 'age-day', '21');
  await tap(page, 'age-continue');
  await expect(page.getByText('Come back at 18')).toBeVisible();
  expect(errors).toEqual([]);
});

test('a copy of your data downloads as text and as JSON, account and settings included', async ({
  page,
}) => {
  const errors = watchErrors(page);
  await toSignUp(page);
  await tap(page, 'exercise-skip');
  await tap(page, 'continue-google');
  await throughOnboarding(page);
  await tap(page, 'ready-home');
  await page.goto('/settings');
  await tap(page, 'open-your-data');
  await expect(page.getByText('One file with everything kept about you.')).toBeVisible();
  for (const [button, name] of [
    ['export-to-read', /^nobody-gets-me-\d{4}-\d{2}-\d{2}\.txt$/],
    ['export-data', /^nobody-gets-me-\d{4}-\d{2}-\d{2}\.json$/],
  ] as const) {
    const downloading = page.waitForEvent('download');
    await tap(page, button);
    const download = await downloading;
    expect(download.suggestedFilename()).toMatch(name);
    const contents = readFileSync(await download.path(), 'utf8');
    expect(contents).toContain('google@demo.example');
    if (button === 'export-data') {
      expect(JSON.parse(contents).setup.supportMode).toBe('understand');
    }
    await expect(page.getByText('Your file is ready.')).toBeVisible();
  }
  // The address on its own, signed out, offers nothing.
  await page.evaluate(() => localStorage.clear());
  await page.goto('/your-data');
  await expect(page.getByText('Log in first to download your data.')).toBeVisible();
  await expect(shown(page, 'export-to-read')).toBeDisabled();
  expect(errors).toEqual([]);
});

test('deleting the account says so once it’s done, and leaves nothing saved in the browser', async ({
  page,
}) => {
  const errors = watchErrors(page);
  await toSignUp(page);
  await tap(page, 'exercise-skip');
  await tap(page, 'continue-google');
  await throughOnboarding(page);
  await tap(page, 'ready-home');
  await page.goto('/settings');
  await tap(page, 'delete-account');
  await tap(page, 'delete-account');
  await expect(page.getByText(/^Your account is deleted, and so is/)).toBeVisible();
  await expect(page.getByText('A hundred theories.')).toBeVisible();
  const left = await page.evaluate(() =>
    Object.keys(localStorage).filter((key) => key.startsWith('ngm.')),
  );
  // Only onboarding's flags, now empty, and the demo's own empty list of accounts.
  expect(left.sort()).toEqual(['ngm.demo-records', 'ngm.onboarding']);
  expect(await page.evaluate(() => localStorage.getItem('ngm.demo-records'))).toBe('{}');
  expect(errors).toEqual([]);
});

test('with Plus off, plans never show, and the free limit offers only saved cards and Home', async ({
  page,
}) => {
  const errors = watchErrors(page);
  await toSignUp(page);
  await tap(page, 'exercise-skip');
  await tap(page, 'continue-google');
  await throughOnboarding(page);
  await tap(page, 'ready-home');
  await expect(shown(page, 'start-session')).toBeVisible();

  for (const address of ['/plans', '/plans?reason=limit', '/onboarding/plus']) {
    await page.goto(address);
    await expect(shown(page, 'start-session')).toBeVisible();
    await expect(page).toHaveURL(/\/$/);
    await expect(
      page.getByText(/Unlock Plus|Upgrade|Subscribe|isn’t available to buy/),
    ).toHaveCount(0);
  }

  // The free trial's two sessions, as if used up.
  await page.evaluate(() => {
    const now = new Date();
    localStorage.setItem(
      'ngm.plans',
      JSON.stringify({
        state: { month: `${now.getFullYear()}-${now.getMonth() + 1}`, used: 2, resetsOn: null },
        version: 4,
      }),
    );
  });
  await page.reload();
  await tap(page, 'start-session');
  await expect(page.getByText('You’ve used your free Clarity Sessions.')).toBeVisible();
  await expect(page.getByTestId('session-limit-body')).toHaveText(
    'Your 2 free sessions have been used.',
  );
  await expect(page.getByTestId('chat-input')).toHaveCount(0);
  await expect(page.getByText(/Unlock Plus|Upgrade|Subscribe|See plans/)).toHaveCount(0);
  await tap(page, 'limit-saved-cards');
  await expect(page).toHaveURL(/\/history$/);
  // Help is still a tap away.
  await page.goto('/settings');
  await tap(page, 'open-help');
  await expect(page.getByLabel('Call 988 Lifeline on 9 8 8')).toBeVisible();
  expect(errors).toEqual([]);
});

test('saved chats follow the account: turned on with a recovery key, back after logging in again', async ({
  page,
}) => {
  const errors = watchErrors(page);
  await toSignUp(page);
  await tap(page, 'exercise-skip');
  await tap(page, 'continue-google');
  await throughOnboarding(page);
  await tap(page, 'ready-home');

  // A saved chat on this browser, as if it had been kept from a session.
  await page.evaluate(() => {
    const card = {
      id: 'e2e-card',
      savedAt: new Date().toISOString(),
      topic: 'work',
      title: 'Left off the meeting invite',
      summary: 'I wasn’t invited to the planning meeting.',
      feelings: ['uncertain'],
      needs: ['clarity'],
      lines: [{ id: 'k1', side: 'known', text: 'The invite went out on Monday', trap: null }],
      unknowns: [],
      perspectives: [],
      honestQuestion: 'What do you know for sure?',
      concern: null,
      nextStep: null,
      words: { text: 'I wasn’t invited to the planning meeting.', answers: [] },
      reminder: null,
      revisits: [],
      resolved: false,
    };
    localStorage.setItem(
      'ngm.reflections',
      JSON.stringify({ state: { reflections: [card] }, version: 3 }),
    );
  });
  await page.goto('/settings');
  await expect(page.getByText('Off · kept only on this device')).toBeVisible();

  await tap(page, 'open-history-sync');
  await expect(
    page.getByText('Your history on every device', { exact: true }).last(),
  ).toBeVisible();
  await tap(page, 'turn-on-history');
  await expect(page.getByText('Save your recovery key')).toBeVisible();
  const recoveryKey = (await shown(page, 'recovery-key').textContent()) ?? '';
  expect(recoveryKey.replace(/-/g, '')).toMatch(/^[0-9A-Z]{24}$/);
  await tap(page, 'saved-recovery-key');
  await expect(page.getByText('Your history is on')).toBeVisible();
  await tap(page, 'history-done');
  await expect(page.getByText('On · only you can read it')).toBeVisible();

  // Logging out clears this browser; logging back in asks for the key once, then it's all back.
  await tap(page, 'log-out');
  await tap(page, 'log-out');
  await expect(page.getByText('A hundred theories.')).toBeVisible();
  await tap(page, 'auth-log-in');
  await tap(page, 'continue-google');
  await expect(page.getByText('Bring your history here')).toBeVisible();
  await type(page, 'recovery-key-input', 'AAAA-AAAA-AAAA-AAAA-AAAA-AAAA');
  await tap(page, 'restore-history');
  await expect(page.getByText('That key doesn’t fit. Check it and try again.')).toBeVisible();
  await type(page, 'recovery-key-input', recoveryKey.toLowerCase());
  await tap(page, 'restore-history');
  await expect(page.getByText('Your history is on')).toBeVisible();
  await tap(page, 'history-done');

  // Still there after the app is opened again: kept on this browser, not only on screen. It
  // opens on Home while the encrypted storage is read, and goes to History from there.
  await page.goto('/');
  await tap(page, 'tab-history');
  await expect(page.getByText('Left off the meeting invite')).toBeVisible();
  expect(errors).toEqual([]);
});

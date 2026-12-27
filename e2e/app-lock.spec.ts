import { createHash } from 'node:crypto';

import { expect, type Page, test } from '@playwright/test';

/**
 * The app lock in a real browser: a PIN set before scrypt still opens the app and its hash is
 * upgraded, and a new PIN is stored the new way.
 */

const at = '2026-12-01T18:00:00.000Z';
const oldHash = createHash('sha256').update('old-salt:2580').digest('hex');

async function asSignedIn(page: Page, lock: object | null) {
  await page.goto('/favicon.ico');
  await page.evaluate(
    ({ at, lock }) => {
      const setup = {
        privacyConsent: { version: '2026-12-24.1-draft', acceptedAt: at },
        safetyAcknowledgedAt: at,
        completedAt: at,
        interests: [],
        supportMode: 'understand',
      };
      const save = (name: string, value: unknown) =>
        localStorage.setItem(name, JSON.stringify(value));
      save('ngm.demo-account', {
        id: 'demo-a@b.co',
        email: 'a@b.co',
        adultConfirmedAt: at,
        setup,
        newAccount: false,
      });
      save('ngm.onboarding', {
        state: { adultConfirmedAt: at, ageBlockedAt: null, ...setup },
        version: 3,
      });
      if (lock) {
        save('ngm.lock', lock);
        localStorage.setItem('ngm.lock-on', '1');
      }
    },
    { at, lock },
  );
}

const storedLock = (page: Page) =>
  page.evaluate(() => JSON.parse(localStorage.getItem('ngm.lock') ?? 'null'));

async function type(page: Page, pin: string) {
  for (const digit of pin) {
    await page.locator(`[data-testid="pin-key-${digit}"] >> visible=true`).first().click();
  }
}

test('a PIN from before still opens the app, and its hash is upgraded', async ({ page }) => {
  await asSignedIn(page, { salt: 'old-salt', hash: oldHash, biometrics: false });
  await page.goto('/');
  await expect(page.getByTestId('lock-screen')).toBeVisible();
  await expect.poll(async () => (await storedLock(page)).cost).toEqual({ N: 16384, r: 8, p: 5 });
  expect(JSON.stringify(await storedLock(page))).not.toContain(oldHash);

  await page.reload();
  await expect(page.getByTestId('lock-screen')).toBeVisible();
  await page.waitForTimeout(1500); // the splash
  await type(page, '1111');
  await expect(page.getByText('That PIN didn’t match. Try again.').first()).toBeVisible();
  await type(page, '2580');
  await expect(page.getByTestId('lock-screen')).toHaveCount(0);
});

test('a new PIN locks the app and opens it again', async ({ page }) => {
  await asSignedIn(page, null);
  await page.goto('/app-lock');
  await expect(page.getByTestId('pin-setup-step')).toHaveText('Choose a 4-digit PIN');
  await page.waitForTimeout(1500);
  await type(page, '2580');
  await expect(page.getByTestId('pin-setup-step')).toHaveText('Type it again to confirm');
  await type(page, '2580');
  await expect.poll(async () => (await storedLock(page))?.cost).toEqual({ N: 16384, r: 8, p: 5 });

  await page.goto('/');
  await expect(page.getByTestId('lock-screen')).toBeVisible();
  await page.waitForTimeout(1500);
  await type(page, '2580');
  await expect(page.getByTestId('lock-screen')).toHaveCount(0);
});

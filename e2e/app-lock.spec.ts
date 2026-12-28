import { createHash } from 'node:crypto';

import { expect, type Page, test } from '@playwright/test';

/**
 * The app lock in a real browser: a PIN set before scrypt still opens the app and its hash moves
 * out of plain storage, and a new PIN is never put there.
 */

const at = '2026-12-01T18:00:00.000Z';
const oldHash = createHash('sha256').update('old-salt:2580').digest('hex');

async function asSignedIn(page: Page, lock: object | null) {
  await page.goto('/favicon.ico');
  await page.evaluate(
    ({ at, lock }) => {
      const setup = {
        privacyConsent: { version: '2026-12-28.1', acceptedAt: at },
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

/** The names of what's in plain storage and in the encrypted storage. */
const kept = (page: Page) =>
  page.evaluate(async () => {
    const database = await new Promise<IDBDatabase>((resolve, reject) => {
      const opening = indexedDB.open('ngm.encrypted');
      opening.onsuccess = () => resolve(opening.result);
      opening.onerror = () => reject(opening.error);
    });
    const sealed = await new Promise<string[]>((resolve) => {
      const asking = database.transaction('values').objectStore('values').getAllKeys();
      asking.onsuccess = () => resolve(asking.result.map(String));
    });
    database.close();
    return { plain: Object.keys(localStorage), sealed };
  });

async function expectSealedLock(page: Page) {
  await expect.poll(async () => (await kept(page)).sealed).toContain('ngm.lock');
  await expect.poll(async () => (await kept(page)).plain).not.toContain('ngm.lock');
}

async function type(page: Page, pin: string) {
  for (const digit of pin) {
    await page.locator(`[data-testid="pin-key-${digit}"] >> visible=true`).first().click();
  }
}

test('a PIN from before still opens the app, and its hash leaves plain storage', async ({
  page,
}) => {
  await asSignedIn(page, { salt: 'old-salt', hash: oldHash, biometrics: false });
  await page.goto('/');
  await expect(page.getByTestId('lock-screen')).toBeVisible();
  await expectSealedLock(page);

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
  await expectSealedLock(page);

  await page.goto('/');
  await expect(page.getByTestId('lock-screen')).toBeVisible();
  await page.waitForTimeout(1500);
  await type(page, '2580');
  await expect(page.getByTestId('lock-screen')).toHaveCount(0);
});

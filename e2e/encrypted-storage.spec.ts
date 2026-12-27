import { expect, type Page, test } from '@playwright/test';

/**
 * Saved cards and calls in a real browser: what an older version left in plain text is moved into
 * the encrypted storage without losing anything, stays there through reloads and edits, and goes
 * when the person logs out.
 */

const at = '2026-12-01T18:00:00.000Z';

const card = {
  id: 'c1',
  savedAt: at,
  topic: 'friendship',
  title: 'Maya went quiet',
  summary: 'Maya stopped replying after the party.',
  feelings: [],
  needs: [],
  lines: [{ id: 'l1', side: 'known', text: 'She hasn’t replied since Friday', trap: null }],
  unknowns: [],
  perspectives: [],
  honestQuestion: '',
  concern: null,
  nextStep: null,
  words: { text: 'Maya stopped replying 😔', answers: [] },
  conversation: [{ from: 'you', text: 'Maya stopped replying 😔' }],
  reminder: null,
  revisits: [],
  resolved: false,
};

const call = {
  id: 'call1',
  startedAt: at,
  endedAt: at,
  voice: 'warm',
  input: 'typed',
  lines: [{ id: 't1', at, speaker: 'you', text: 'I keep thinking about Maya' }],
  concern: null,
  session: null,
  reflectionId: null,
};

/** Someone who used the version before encryption, with a card and a call saved. */
async function asBefore(page: Page) {
  await page.goto('/favicon.ico');
  await page.evaluate(
    ({ at, card, call }) => {
      const setup = {
        privacyConsent: { version: '2026-12-27.4-draft', acceptedAt: at },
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
      save('ngm.reflections', { state: { reflections: [card] }, version: 3 });
      save('ngm.calls', { state: { calls: [call] }, version: 1 });
    },
    { at, card, call },
  );
}

/** Everything this site keeps, as text: plain storage, and the raw bytes of the encrypted one. */
const kept = (page: Page) =>
  page.evaluate(async () => {
    const database = await new Promise<IDBDatabase>((resolve, reject) => {
      const opening = indexedDB.open('ngm.encrypted');
      opening.onsuccess = () => resolve(opening.result);
      opening.onerror = () => reject(opening.error);
    });
    const all = <T>(store: string) =>
      new Promise<T[]>((resolve) => {
        const asking = database.transaction(store).objectStore(store).getAll();
        asking.onsuccess = () => resolve(asking.result as T[]);
      });
    const [key] = await all<CryptoKey>('keys');
    const values = await all<{ iv: Uint8Array; data: ArrayBuffer }>('values');
    database.close();
    return {
      plain: JSON.stringify({ ...localStorage }),
      sealed: values.map(({ data }) => new TextDecoder('latin1').decode(data)).join('\n'),
      key: { ...key.algorithm, extractable: key.extractable },
      exported: await crypto.subtle.exportKey('raw', key).then(
        () => true,
        () => false,
      ),
    };
  });

const row = (page: Page, testId: string) =>
  page.locator(`[data-testid="${testId}"] >> visible=true`).first();

/** Taps once the screen has settled. */
async function tap(page: Page, testId: string) {
  await row(page, testId).waitFor({ state: 'visible' });
  await page.waitForTimeout(600);
  await row(page, testId).click();
}

test('cards and calls saved before are encrypted, and nothing is lost', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await asBefore(page);

  await page.goto('/history');
  await expect(row(page, 'card-row-c1')).toContainText('Maya went quiet');
  await expect.poll(async () => (await kept(page)).plain).not.toContain('Maya');
  const after = await kept(page);
  expect(after.plain).not.toContain('ngm.reflections');
  expect(after.plain).not.toContain('ngm.calls');
  expect(after.sealed.length).toBeGreaterThan(100);
  expect(after.sealed).not.toContain('Maya');
  expect(after.key).toEqual({ name: 'AES-GCM', length: 256, extractable: false });
  expect(after.exported).toBe(false);

  // Still there after a reload, and the call's transcript with it.
  await page.reload();
  await expect(row(page, 'card-row-c1')).toContainText('Maya went quiet');
  await tap(page, 'history-calls');
  await tap(page, 'call-row-call1');
  await expect(row(page, 'transcript')).toContainText('I keep thinking about Maya');

  // A change is saved encrypted too.
  await page.goto('/card/c1');
  await tap(page, 'edit-card');
  await page.getByTestId('edit-title').fill('Maya and the party');
  await tap(page, 'edit-save');
  await expect(row(page, 'clarity-card')).toContainText('Maya and the party');
  await page.waitForTimeout(500);
  await page.goto('/history');
  await expect(row(page, 'card-row-c1')).toContainText('Maya and the party');
  const changed = await kept(page);
  expect(changed.plain + changed.sealed).not.toContain('Maya');
  expect(errors).toEqual([]);
});

test('logging out clears what was moved', async ({ page }) => {
  await asBefore(page);
  await page.goto('/history');
  await expect(row(page, 'card-row-c1')).toBeVisible();
  await page.goto('/settings');
  await tap(page, 'log-out');
  await tap(page, 'log-out');
  await expect(page.getByText('A hundred theories.')).toBeVisible();
  await page.waitForTimeout(500);

  // The same person again, with setup finished but nothing put back.
  const { plain } = await kept(page);
  expect(plain).not.toContain('Maya');
  await page.evaluate((at) => {
    const setup = {
      privacyConsent: { version: '2026-12-27.4-draft', acceptedAt: at },
      safetyAcknowledgedAt: at,
      completedAt: at,
      interests: [],
      supportMode: 'understand',
    };
    const user = { id: 'demo-a@b.co', email: 'a@b.co', adultConfirmedAt: at, setup };
    localStorage.setItem('ngm.demo-account', JSON.stringify(user));
    const state = { adultConfirmedAt: at, ageBlockedAt: null, ...setup };
    localStorage.setItem('ngm.onboarding', JSON.stringify({ state, version: 3 }));
  }, at);
  await page.goto('/history');
  await expect(row(page, 'history-chats')).toContainText('0');
  await expect(row(page, 'history-calls')).toContainText('0');
  await expect(page.getByTestId('card-row-c1')).toHaveCount(0);
});

// The website in a real browser, at every designed size. Run with: npm run website:test
import { expect, test } from '@playwright/test';

const PAGES = [
  '/',
  '/vision',
  '/about',
  '/how-it-works',
  '/journal',
  '/pricing',
  '/faq',
  '/privacy',
  '/terms',
  '/contact',
];
const ARTICLES = [
  'one-unanswered-text',
  'stop-replaying-conversations',
  'friend-feeling-distant',
  'am-i-overthinking-this',
  'feeling-left-out',
  'communicate-without-arguing',
  'mixed-signals',
  'when-your-mind-assumes-the-worst',
  'speak-up-wait-or-let-it-go',
  'what-happened-vs-what-it-means',
];
const ROUTES = [...PAGES, ...ARTICLES.map((slug) => `/journal/${slug}`)];
const SITE = 'https://nobodygetsmee.com';

const width = (info) => info.project.use.viewport.width;
const wideNav = (info) => width(info) >= 1024;

/** Collects console errors, page errors and failed requests. */
function watch(page) {
  const problems = [];
  page.on('console', (message) => message.type() === 'error' && problems.push(message.text()));
  page.on('pageerror', (error) => problems.push(error.message));
  page.on('response', (response) => {
    if (response.status() >= 400 && !response.url().endsWith('/favicon.ico')) {
      problems.push(`${response.status()} ${response.url()}`);
    }
  });
  return problems;
}

/** Scrolls to where the homepage's story (story.js) reaches `share`, and waits for it. */
async function storyAt(page, share) {
  await page.evaluate((p) => window.scrollTo(0, window.nobodyGetsMeStory.scrollFor(p)), share);
  // Settled: the eased progress has arrived where the scroll is, and that's `share`.
  await expect
    .poll(
      () =>
        page.evaluate(() => {
          const story = window.nobodyGetsMeStory;
          return story.progress === story.target ? story.progress : -1;
        }),
      { timeout: 20000 },
    )
    .toBeCloseTo(share, 3);
}

async function scrollThrough(page) {
  await page.evaluate(async () => {
    const step = Math.round(window.innerHeight * 0.7);
    for (let y = 0; y < document.documentElement.scrollHeight; y += step) {
      window.scrollTo(0, y);
      await new Promise((resolve) => setTimeout(resolve, 60));
    }
    window.scrollTo(0, 0);
  });
}

test.describe('every page', () => {
  for (const route of ROUTES) {
    test(`${route} loads cleanly, with its metadata, links and images`, async ({
      page,
      request,
    }) => {
      const problems = watch(page);
      const response = await page.goto(route);
      expect(response.status()).toBe(200);

      await expect(page.locator('h1')).toHaveCount(1);
      await expect(page).toHaveTitle(/Nobody Gets Me/);
      const description = await page.locator('meta[name="description"]').getAttribute('content');
      expect(description.length).toBeGreaterThan(40);
      await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
        'href',
        route === '/' ? `${SITE}/` : `${SITE}${route}`,
      );
      const og = await page.locator('meta[property="og:image"]').getAttribute('content');
      expect(og.startsWith(`${SITE}/assets/og/`)).toBe(true);
      expect((await request.get(og.replace(SITE, ''))).status()).toBe(200);
      const ld = await page.locator('script[type="application/ld+json"]').allTextContents();
      const types = ld.map((text) => JSON.parse(text)['@type']);
      expect(types).toContain('Organization');

      await scrollThrough(page);

      // Nothing sticks out sideways.
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(overflow).toBeLessThanOrEqual(0);

      // Every internal link and every image resolves.
      const urls = await page.evaluate(() => {
        const set = new Set();
        document
          .querySelectorAll('a[href^="/"]')
          .forEach((a) => set.add(a.getAttribute('href').split('#')[0]));
        document.querySelectorAll('source[srcset]').forEach((source) => {
          source
            .getAttribute('srcset')
            .split(',')
            .map((candidate) => candidate.trim().split(/\s+/)[0])
            .filter(Boolean)
            .forEach((src) => set.add(src));
        });
        document.querySelectorAll('img').forEach((img) => {
          set.add(img.getAttribute('src'));
          (img.getAttribute('srcset') ?? '')
            .split(',')
            .map((candidate) => candidate.trim().split(/\s+/)[0])
            .filter(Boolean)
            .forEach((src) => set.add(src));
        });
        return [...set];
      });
      for (const url of urls) {
        expect((await request.get(url)).status(), url).toBe(200);
      }

      // Every image has alt text (empty for decoration).
      const missingAlt = await page.locator('img:not([alt])').count();
      expect(missingAlt).toBe(0);

      expect(problems).toEqual([]);
    });
  }

  test('page titles and descriptions are unique', async ({ request }, info) => {
    test.skip(info.project.name !== 'desktop-1440', 'once is enough');
    const titles = new Set();
    const descriptions = new Set();
    for (const route of ROUTES) {
      const html = await (await request.get(route)).text();
      titles.add(html.match(/<title>([^<]+)<\/title>/)[1]);
      descriptions.add(html.match(/<meta name="description" content="([^"]+)"/)[1]);
    }
    expect(titles.size).toBe(ROUTES.length);
    expect(descriptions.size).toBe(ROUTES.length);
  });

  test('sitemap, robots and the not-found page', async ({ request, page }, info) => {
    test.skip(info.project.name !== 'desktop-1440', 'once is enough');
    const sitemap = await (await request.get('/sitemap.xml')).text();
    for (const route of ROUTES) {
      expect(sitemap).toContain(`<loc>${route === '/' ? `${SITE}/` : `${SITE}${route}`}</loc>`);
    }
    expect(sitemap.match(/<loc>/g)).toHaveLength(ROUTES.length);
    expect(await (await request.get('/robots.txt')).text()).toContain(
      `Sitemap: ${SITE}/sitemap.xml`,
    );
    // Addresses people type or put in a bio never 404: they go on into the app, to the same
    // sign-up and log-in the site's own buttons open.
    const app = 'https://nobody-gets-me-app.web.app';
    for (const [from, to] of [
      ['/app', `${app}/`],
      ['/app/history', `${app}/history`],
      ['/signup', `${app}/auth/age`],
      ['/sign-up', `${app}/auth/age`],
      ['/start', `${app}/auth/age`],
      ['/join', `${app}/auth/age`],
      ['/get-started', `${app}/auth/age`],
      ['/login', `${app}/auth/log-in`],
      ['/log-in', `${app}/auth/log-in`],
      ['/signin', `${app}/auth/log-in`],
      ['/sign-in', `${app}/auth/log-in`],
    ]) {
      const answer = await request.get(from, { maxRedirects: 0 });
      expect(answer.status(), from).toBe(302);
      expect(answer.headers().location, from).toBe(to);
    }
    await page.goto('/');
    const startFree = await page.locator('.hero__ctas a').first().getAttribute('data-path');
    expect(startFree).toBe('/auth/age');
    const missing = await page.goto('/not-a-page');
    expect(missing.status()).toBe(404);
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex');
  });
});

test.describe('navigation', () => {
  test('desktop bar: links, current page and the glass after 48px', async ({ page }, info) => {
    test.skip(!wideNav(info), 'the bar shows its links from 1024px');
    await page.goto('/vision');
    const nav = page.locator('[data-nav]');
    for (const name of ['How It Works', 'Vision', 'Journal', 'Pricing']) {
      await expect(nav.getByRole('link', { name, exact: true })).toBeVisible();
    }
    await expect(nav.getByRole('link', { name: 'Vision', exact: true })).toHaveAttribute(
      'aria-current',
      'page',
    );
    await expect(nav.getByRole('link', { name: 'Log in' })).toBeVisible();
    await expect(nav.getByRole('link', { name: 'Start Free' })).toBeVisible();
    await expect(nav).not.toHaveClass(/is-scrolled/);
    await page.mouse.wheel(0, 200);
    await expect(nav).toHaveClass(/is-scrolled/);
    const height = await nav.evaluate((element) => element.getBoundingClientRect().height);
    expect(height).toBe(76);
  });

  test('menu on smaller screens opens, traps focus and closes', async ({ page }, info) => {
    test.skip(wideNav(info), 'below 1024px only');
    await page.goto('/');
    const toggle = page.getByRole('button', { name: 'Open menu' });
    await expect(toggle).toBeVisible();
    const height = await page
      .locator('[data-nav]')
      .evaluate((element) => element.getBoundingClientRect().height);
    expect(height).toBe(64);
    await toggle.click();
    const menu = page.getByRole('dialog', { name: 'Menu' });
    await expect(menu).toBeVisible();
    await expect(toggle).toHaveAttribute('aria-expanded', 'true');
    for (const name of ['How It Works', 'Vision', 'Journal', 'Pricing', 'Log in', 'Start Free']) {
      await expect(menu.getByRole('link', { name, exact: true })).toBeVisible();
    }
    await expect(menu.getByRole('button', { name: 'Close menu' })).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(menu).toBeHidden();
    await expect(toggle).toBeFocused();

    await toggle.click();
    await menu.getByRole('link', { name: 'Journal', exact: true }).click();
    await expect(page).toHaveURL(/\/journal$/);
  });

  test('skip link and keyboard focus', async ({ page }) => {
    await page.goto('/');
    await page.keyboard.press('Tab');
    const skip = page.getByRole('link', { name: 'Skip to content' });
    await expect(skip).toBeFocused();
    const outline = await skip.evaluate((element) => getComputedStyle(element).outlineStyle);
    expect(outline).not.toBe('none');
  });
});

test.describe('calls to action', () => {
  test('sign-up and log-in go into the app; nothing else does', async ({ page }) => {
    await page.goto('/');
    const signUps = page.locator('a[data-app-link][data-path="/auth/age"]');
    expect(await signUps.count()).toBeGreaterThanOrEqual(4);
    for (const href of await signUps.evaluateAll((links) => links.map((link) => link.href))) {
      expect(href).toMatch(/\/auth\/age$/);
    }
    for (const href of await page
      .locator('a[data-app-link][data-path="/auth/log-in"]')
      .evaluateAll((links) => links.map((link) => link.href))) {
      expect(href).toMatch(/\/auth\/log-in$/);
    }
    await expect(
      page.locator('.hero').getByRole('link', { name: 'See How It Works' }),
    ).toHaveAttribute('href', '/how-it-works');
    // No store badges, no email addresses, no purchase buttons.
    await expect(page.locator('a[href*="apps.apple.com"], a[href*="play.google.com"]')).toHaveCount(
      0,
    );
    await expect(page.locator('a[href^="mailto:"]')).toHaveCount(0);
  });

  test('the event interface records names only, never content', async ({ page }) => {
    await page.goto('/');
    await page.evaluate(() => {
      document
        .querySelectorAll('a')
        .forEach((link) => link.addEventListener('click', (event) => event.preventDefault()));
    });
    await page.locator('.hero a[data-app-link]').click();
    const demo = page.locator('#home-facts');
    await demo.getByRole('button', { name: '“They are ignoring me.”' }).click();
    const events = await page.evaluate(() => window.nobodyGetsMeEvents);
    const names = events.map((event) => event.name);
    expect(names).toEqual(['page_view', 'hero_cta_click', 'signup_initiation', 'demo_start']);
    for (const event of events) {
      expect(
        Object.keys(event).every((key) =>
          ['name', 'path', 'at', 'target', 'demo', 'slug'].includes(key),
        ),
      ).toBe(true);
    }
    expect(JSON.stringify(events)).not.toContain('ignoring');
  });
});

test.describe('the homepage', () => {
  test('the chapters in their order, with the copy as written', async ({ page }) => {
    await page.goto('/');
    // One page heading, and a section heading for every chapter, in the story's order.
    await expect(page.locator('h1')).toHaveCount(1);
    const headings = await page.locator('main h1, main h2').allTextContents();
    expect(headings.map((text) => text.replace(/\s+/g, ' ').trim())).toEqual([
      'One text.A hundred theories.',
      'Some things are easier to say than to type.',
      'One moment. So many possible meanings.',
      'What happened isn’t always what you think happened.',
      'Less going in circles. More room to think.',
      'Leave with a clearer picture.',
      'You don’t have to react right now.',
      'An AI that helps you think. Not one that thinks for you.',
      'Before you react, see it from another perspective.',
      'Start with what you need.',
    ]);
    // Each chapter is its own section, labelled by its heading, in this order in the page.
    const sections = await page.$$eval('main > section', (elements) =>
      elements.map((element) => element.getAttribute('aria-labelledby')),
    );
    expect(sections).toEqual([
      'hero-title',
      'call-title',
      'meanings-title',
      'facts-title',
      'process-title',
      'card-title',
      'pause-title',
      'philosophy-title',
      'final-title',
      'pricing-title',
    ]);
    // After the card: the pause, then the philosophy, then the final call, then pricing.
    const order = await page.evaluate(() => {
      const top = (selector) =>
        document.querySelector(selector).getBoundingClientRect().top + window.scrollY;
      return ['.clarity-card', '[data-timer]', '.philosophy', '.resolve', '.pricing-preview'].map(
        top,
      );
    });
    for (let i = 1; i < order.length; i++) {
      expect(order[i]).toBeGreaterThan(order[i - 1]);
    }
    // The pause's controls and copy are as they were, with no sound anywhere.
    const timer = page.locator('[data-timer]');
    await expect(timer.getByRole('button')).toHaveText(['Start', 'Pause', 'Reset']);
    await expect(page.locator('main audio, main video')).toHaveCount(0);
    await expect(page.locator('.statements li')).toHaveCount(5);
    await expect(page.locator('.statements li strong').first()).toHaveText('Not therapy.');
    await expect(page.locator('.hero__sub')).toHaveText('Clarity before you react.');
    await expect(page.locator('.hero__ctas a')).toHaveText(['Start Free', 'See How It Works']);
    await expect(page.locator('.hero .moment')).toContainText('Seen 8:42 PM');
    await expect(page.locator('.hero .moment')).toContainText(
      'You: Hey, are we still meeting today?',
    );
    await expect(page.locator('.resolve__line')).toHaveText(
      'One moment. Fewer theories. A step you chose.',
    );
  });

  test('a call plays out loud in captions, ends in a Clarity Card, and plays again', async ({
    page,
  }) => {
    test.setTimeout(120000);
    await page.goto('/');
    const call = page.locator('[data-call]');
    await expect(call).toHaveAttribute('role', 'group');
    await expect(call).toHaveAttribute('aria-label', 'Illustrative call');
    // The whole call is there for screen readers: six turns, and the card it ends with.
    await expect(call.locator('.call-line')).toHaveCount(6);
    await expect(call.locator('.call-line__who')).toHaveText([
      'Guide',
      'You',
      'Guide',
      'You',
      'Guide',
      'You',
    ]);
    await expect(call.locator('.call__control')).toHaveText(['Speaker', 'Mute', 'End']);
    await expect(call.locator('.call-card dt')).toHaveText([
      'What I know',
      'What I am assuming',
      'Another perspective',
    ]);
    // Nothing plays a sound, and the next step is left to the person.
    await expect(page.locator('main audio, main video')).toHaveCount(0);
    await expect(call.locator('.call-card__next')).toHaveText('Your next step is yours to choose.');
    // It waits until it's seen, then plays: the card is hidden until the call ends.
    await expect(call).toHaveClass(/is-live/);
    await expect(call.locator('[data-call-time]')).toHaveText('0:00');
    await call
      .locator('.call__screen')
      .evaluate((element) => element.scrollIntoView({ block: 'center' }));
    await expect(call.locator('.call-line.is-on').first()).toBeVisible();
    // The card is there from the start, an outline that fills in as the talk reaches each row,
    // so nothing beside the call is ever empty.
    await expect(call.locator('.call-card')).toBeVisible();
    await expect(call.locator('.call-card')).toHaveCSS('opacity', '1');
    await expect(call).not.toHaveClass(/is-carded/);
    await expect(call.locator('[data-call-card-state]')).toHaveText('Filling in');
    await expect(call.locator('.call-card__row--know')).toHaveClass(/is-in/, { timeout: 30000 });
    await expect(call.locator('.call-card__row--perspective')).not.toHaveClass(/is-in/);
    await expect(call.locator('.call-card__habit')).toHaveText(
      'Thinking habit: Guessing their thoughts',
    );
    // The page keeps its height when the call ends (the replay's place is kept), so the story
    // never moves under the reader.
    const height = await page.evaluate(() => document.documentElement.scrollHeight);
    await expect(call).toHaveAttribute('data-played', 'true', { timeout: 60000 });
    expect(await page.evaluate(() => document.documentElement.scrollHeight)).toBe(height);
    await expect(call.locator('[data-call-status]')).toHaveText('Call ended');
    await expect(call).toHaveClass(/is-carded/);
    await expect(call.locator('[data-call-card-state]')).toHaveText('Ready');
    await expect(call.locator('[data-call-row].is-in')).toHaveCount(4);
    const events = await page.evaluate(() =>
      window.nobodyGetsMeEvents.filter((event) => event.demo === 'voice-call').map((e) => e.name),
    );
    expect(events).toEqual(['demo_start', 'demo_completion']);
    // Again, and the pause control holds it where it is.
    await call.getByRole('button', { name: 'Play the call again' }).click();
    await expect(call).toHaveAttribute('data-played', 'false');
    await expect(call.locator('[data-call-status]')).not.toHaveText('Call ended');
    await expect(call.locator('.call__screen')).toBeInViewport({ ratio: 0.45 });
    await expect(call.locator('[data-call-time]')).not.toHaveText('0:00');
    await page.locator('[data-motion-toggle]:visible').click();
    const held = await call.locator('[data-call-time]').textContent();
    await page.waitForTimeout(1500);
    await expect(call.locator('[data-call-time]')).toHaveText(held);
    await page.locator('[data-motion-toggle]:visible').click();
    await expect(call.locator('[data-call-time]')).not.toHaveText(held);
  });

  test('facts and assumptions: sort, move, finish and replay, with no score', async ({ page }) => {
    await page.goto('/');
    const demo = page.locator('#home-facts');
    await demo.scrollIntoViewIfNeeded();
    await demo.getByRole('button', { name: '“They have read the message.”' }).click();
    await expect(demo.locator('[data-choose]')).toBeVisible();
    await expect(demo).toHaveClass(/is-choosing/);
    await demo.getByRole('button', { name: 'What I know', exact: true }).click();
    await expect(demo.locator('[data-bin="know"] .placed')).toHaveCount(1);
    await expect(demo.locator('[data-bin="know"] [data-count]')).toHaveText('1');
    await expect(demo).not.toHaveClass(/is-choosing/);
    await expect(demo.locator('[data-feedback]')).toHaveText(/something you can see/);

    // An interpretation placed in "What I know" gets a gentle note, and can be moved.
    await demo.getByRole('button', { name: '“They are busy.”' }).click();
    await demo.getByRole('button', { name: 'What I know', exact: true }).click();
    await expect(demo.locator('[data-feedback]')).toHaveText(/possible reading/);
    await demo.getByRole('button', { name: 'Move “They are busy.” to What I’m assuming' }).click();
    await expect(demo.locator('[data-bin="assume"] .placed')).toHaveCount(1);

    for (const statement of [
      'They are ignoring me.',
      'They don’t know what to say.',
      'They have lost interest.',
    ]) {
      await demo.getByRole('button', { name: `“${statement}”` }).click();
      await demo.getByRole('button', { name: 'What I’m assuming', exact: true }).click();
    }
    await expect(demo.locator('[data-bin="assume"] .placed')).toHaveCount(4);
    await expect(demo.locator('[data-bin="assume"] [data-count]')).toHaveText('4');
    // A guess shows the thinking habit behind it: a way of reading it, never a label for anyone.
    await expect(demo.locator('.placed__habit')).toHaveText([
      'Thinking habit: Taking it personally',
      'Thinking habit: Guessing their thoughts',
      'Thinking habit: Jumping to the worst',
    ]);
    await expect(demo.locator('[data-end]')).toBeVisible();
    await expect(demo.locator('.fact-demo__closing')).toHaveText(
      'Knowing what happened and knowing what it means are two different things.',
    );
    expect(await demo.innerText()).not.toMatch(/score|correct|wrong|right answer/i);
    const names = await page.evaluate(() => window.nobodyGetsMeEvents.map((event) => event.name));
    expect(names).toContain('demo_completion');

    await demo.getByRole('button', { name: 'Try it again' }).click();
    await expect(demo.locator('[data-pool] [data-statement]')).toHaveCount(5);
    await expect(demo.locator('.placed')).toHaveCount(0);
  });

  test('sorting works from the keyboard alone', async ({ page }, info) => {
    test.skip(width(info) < 1024, 'keyboard on the desktop sizes');
    await page.goto('/');
    const demo = page.locator('#home-facts');
    await demo.scrollIntoViewIfNeeded();
    const first = demo.getByRole('button', { name: '“They have read the message.”' });
    await first.focus();
    await page.keyboard.press('Enter');
    // Focus moves to the first place to put it.
    await expect(demo.getByRole('button', { name: 'What I know', exact: true })).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(demo.locator('[data-bin="know"] .placed')).toHaveCount(1);
    // And on to the next thought waiting to be placed.
    await expect(demo.getByRole('button', { name: '“They are ignoring me.”' })).toBeFocused();
    // Escape lets go of a thought without placing it; choosing it again does too.
    await page.keyboard.press('Enter');
    await expect(demo.locator('[data-choose]')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(demo.locator('[data-choose]')).toBeHidden();
    await expect(demo.getByRole('button', { name: '“They are ignoring me.”' })).toBeFocused();
    await expect(demo.getByRole('button', { name: '“They are ignoring me.”' })).toHaveAttribute(
      'aria-pressed',
      'false',
    );
    // Placing the last one moves focus to "Try it again", never to the page itself.
    for (let i = 0; i < 4; i++) {
      await page.keyboard.press('Enter');
      await page.keyboard.press('Enter');
    }
    await expect(demo.locator('[data-end]')).toBeVisible();
    await expect(demo.getByRole('button', { name: 'Try it again' })).toBeFocused();
  });

  test('changing the situation quickly never leaves two panels', async ({ page }) => {
    await page.goto('/');
    const selector = page.locator('[data-perspective]');
    await selector.locator('[data-pstage]').scrollIntoViewIfNeeded();
    for (const name of ['Cancelled last minute', 'Mixed signals', 'Feeling left out']) {
      await selector.getByRole('tab', { name }).click();
      await page.waitForTimeout(120);
    }
    await selector.getByRole('tab', { name: 'Feeling left out' }).dblclick();
    await expect(selector.locator('[data-panel]:not([hidden])')).toHaveCount(1);
    await expect(selector.locator('[data-panel]:not([hidden])')).toHaveAttribute(
      'data-panel',
      'left-out',
    );
    // Whatever was mid-move settles: every part of the panel ends fully shown.
    await expect
      .poll(() =>
        selector
          .locator('[data-panel="left-out"] .reading, [data-panel="left-out"] .pstage__message')
          .evaluateAll((parts) =>
            parts.map((part) =>
              Number(getComputedStyle(part.closest('.reading-slot') ?? part).opacity),
            ),
          ),
      )
      .toEqual([1, 1, 1, 1]);
  });

  test('perspective selector: click and arrow keys', async ({ page }) => {
    await page.goto('/');
    const selector = page.locator('[data-perspective]').first();
    await selector.getByRole('tab', { name: 'Mixed signals' }).click();
    await expect(selector.getByRole('tab', { name: 'Mixed signals' })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    const panel = selector.getByRole('tabpanel');
    await expect(panel).toHaveCount(1);
    await expect(panel).toContainText('Someone’s words and behavior seem inconsistent.');
    await expect(panel).toContainText(
      'Clarify what you need rather than relying only on interpretation.',
    );
    await expect(selector.locator('[data-panel="mixed"]')).toBeVisible();
    await expect(selector.locator('[data-panel="read"]')).toBeHidden();
    await expect(selector.locator('[data-panel="mixed"] .reading')).toHaveCount(3);
    await selector.getByRole('tab', { name: 'Mixed signals' }).press('ArrowRight');
    await expect(selector.getByRole('tab', { name: 'Feeling left out' })).toBeFocused();
    await expect(selector.getByRole('tabpanel')).toContainText(
      'You discovered that friends met without you.',
    );
    await selector.getByRole('tab', { name: 'Feeling left out' }).press('Home');
    await expect(selector.getByRole('tabpanel')).toContainText(
      'They have seen your message and haven’t replied yet.',
    );
  });

  test('changing the situation changes the thoughts in the field', async ({ page }) => {
    await page.goto('/');
    const echo = page.locator('[data-field="page"] [data-scenario-thought]');
    await expect(echo).toHaveText([
      'Are they ignoring me?',
      'Should I text again?',
      'Maybe they’re just busy.',
    ]);
    await page
      .locator('[data-perspective]')
      .getByRole('tab', { name: 'Cancelled last minute' })
      .click();
    await expect(echo).toHaveText([
      'Did they want to cancel?',
      'Was it something I did?',
      'Should I say it bothered me?',
    ]);
    await page.locator('[data-perspective]').getByRole('tab', { name: 'Feeling left out' }).click();
    await expect(echo).toHaveText([
      'Why wasn’t I invited?',
      'Do they not want me there?',
      'Should I say something?',
    ]);
  });

  test('one reading on its own: it comes forward, and Escape lets it go', async ({ page }) => {
    await page.goto('/');
    const selector = page.locator('[data-perspective]');
    const stage = selector.locator('[data-pstage]');
    await stage.scrollIntoViewIfNeeded();
    const reading = selector.locator('[data-panel="read"] .reading').nth(1);
    await reading.click();
    await expect(reading).toHaveAttribute('aria-pressed', 'true');
    await expect(stage).toHaveClass(/is-focusing/);
    await expect(selector.locator('[data-focus-note]')).toHaveText(
      'Looking at one reading on its own: “They may not know how to respond.” It’s one possibility.',
    );
    // The others step back but stay solid, so nothing shows through them.
    const other = selector.locator('[data-panel="read"] .reading').first();
    await expect(other).toHaveCSS('opacity', '1');
    await expect(other).toHaveCSS('filter', 'none');
    await expect(other).not.toHaveCSS('background-color', 'rgb(64, 91, 255)');
    await page.keyboard.press('Escape');
    await expect(reading).toHaveAttribute('aria-pressed', 'false');
    await expect(stage).not.toHaveClass(/is-focusing/);
    await expect(selector.locator('[data-focus-note]')).toHaveText('Back to all three readings.');
    // Choosing it again and then choosing it once more lets it go too.
    await reading.click();
    await reading.click();
    await expect(reading).toHaveAttribute('aria-pressed', 'false');
  });

  test('the process lights each stage as you reach it', async ({ page }) => {
    await page.goto('/');
    const steps = page.locator('[data-process-step]');
    await expect(steps).toHaveCount(4);
    await expect(page.locator('.process__step h3')).toHaveText([
      'Tell the story',
      'Untangle your thoughts',
      'Consider another perspective',
      'Find your next step',
    ]);
    const reduced = await page.evaluate(
      () => matchMedia('(prefers-reduced-motion: reduce)').matches,
    );
    if (!reduced) {
      await page.locator('.process').scrollIntoViewIfNeeded();
      await expect(steps.nth(3)).not.toHaveClass(/is-on/);
    }
    await steps
      .nth(3)
      .evaluate((element) =>
        window.scrollTo(
          0,
          element.getBoundingClientRect().top + window.scrollY - innerHeight * 0.4,
        ),
      );
    for (let i = 0; i < 4; i++) {
      await expect(steps.nth(i)).toHaveClass(/is-on/);
    }
    await expect
      .poll(() => steps.first().evaluate((element) => element.style.getPropertyValue('--seg')))
      .toBe('1.000');
  });

  test('the Clarity Card comes together from loose fragments, and can again', async ({ page }) => {
    await page.goto('/');
    const clarity = page.locator('[data-clarity]').first();
    const rows = clarity.locator('[data-card-row]');
    await expect(rows).toHaveCount(7);
    await expect(clarity.locator('dt')).toHaveText([
      'Situation',
      'What I feel',
      'What I know',
      'What I am assuming',
      'Another perspective',
      'What matters to me',
      'My next step',
    ]);
    await expect(clarity.locator('dd')).toHaveText([
      'They cancelled plans at the last minute.',
      'Disappointed and a little unimportant.',
      'They cancelled shortly before we were supposed to meet.',
      'They don’t value my time.',
      'Something might genuinely have come up, but I can still communicate how it affected me.',
      'Reliability and consideration.',
      'Tell them I was disappointed and ask to plan another time.',
    ]);
    await expect(rows.nth(3)).toHaveClass(/card-row--assume/);
    await expect(rows.last()).toHaveClass(/card-row--next/);
    await expect(clarity.locator('.clarity-card__tag')).toHaveText('Example Clarity Card');
    await expect(clarity.getByRole('article', { name: 'Example Clarity Card' })).toHaveCount(1);
    const reduced = await page.evaluate(
      () => matchMedia('(prefers-reduced-motion: reduce)').matches,
    );
    if (!reduced) {
      // While it assembles, the card is an outline and its sections are dark fragments.
      await storyAt(page, 0.75);
      await expect(clarity).toHaveClass(/is-assembling/);
      await expect(clarity).toHaveAttribute('data-assembled', 'false');
      await storyAt(page, 0.88);
      await expect(clarity).toHaveAttribute('data-assembled', 'true');
    } else {
      await clarity.scrollIntoViewIfNeeded();
    }
    await expect(clarity).not.toHaveClass(/is-assembling/);
    await expect(clarity.locator('.clarity-card')).toHaveCSS(
      'background-color',
      'rgb(255, 255, 255)',
    );
    expect(Number(await rows.last().evaluate((row) => getComputedStyle(row).opacity))).toBe(1);
    const replay = clarity.getByRole('button', { name: 'Assemble it again' });
    if (reduced) {
      await expect(replay).toBeHidden();
      return;
    }
    await expect(replay).toBeVisible();
    await replay.click();
    await expect(clarity).toHaveAttribute('data-assembled', 'false');
    await expect(clarity).toHaveAttribute('data-assembled', 'true', { timeout: 20000 });
    expect(Number(await rows.first().evaluate((row) => getComputedStyle(row).opacity))).toBe(1);
    // It's an example: nothing about it is kept.
    expect(await page.evaluate(() => Object.keys(localStorage).length)).toBe(0);
  });

  test('the one-minute pause counts down, pauses and resets', async ({ page }) => {
    // The clock stands still from the start; only runFor moves it. The Thought Field draws a
    // frame every 16ms, so with motion on a minute of fake time is thousands of frames; the
    // pause works the same either way, so this runs with reduced motion.
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.clock.install({ time: new Date('2026-01-01T10:00:00Z') });
    await page.clock.pauseAt(new Date('2026-01-01T10:00:01Z'));
    await page.goto('/');
    const timer = page.locator('[data-timer]');
    await timer.scrollIntoViewIfNeeded();
    const time = timer.getByRole('timer');
    await expect(time).toHaveText('1:00');
    await expect(timer.locator('line.is-done')).toHaveCount(0);
    // Starting moves focus to Pause, and pausing moves it back, so it never falls away.
    await timer.getByRole('button', { name: 'Start' }).focus();
    await page.keyboard.press('Enter');
    await expect(timer.getByRole('button', { name: 'Pause' })).toBeFocused();
    // Frames land every 16ms, so the display reads 0:55 once 5s have fully passed.
    await page.clock.runFor(5100);
    await expect(time).toHaveText('0:55');
    await expect(timer.locator('line.is-done')).toHaveCount(5);
    await expect(timer.locator('line.is-now')).toHaveCount(1);
    await page.keyboard.press('Enter');
    await expect(timer.getByRole('button', { name: 'Resume' })).toBeFocused();
    await page.clock.runFor(5000);
    await expect(time).toHaveText('0:55');
    await expect(timer.locator('[data-timer-status]')).toHaveText('Paused.');
    await timer.getByRole('button', { name: 'Reset' }).click();
    await expect(time).toHaveText('1:00');
    await expect(timer.locator('line.is-done')).toHaveCount(0);
    await timer.getByRole('button', { name: 'Start' }).click();
    await page.clock.runFor(61000);
    await expect(time).toHaveText('0:00');
    await expect(timer.locator('line.is-done')).toHaveCount(60);
    await expect(timer.locator('[data-timer-status]')).toHaveText(/That was a minute/);
    await expect(timer.getByRole('button', { name: 'Start again' })).toBeEnabled();
    // No audio anywhere.
    await expect(page.locator('audio, video')).toHaveCount(0);
  });

  test('one continuous background, with nothing painted behind a chapter', async ({ page }) => {
    for (const route of PAGES) {
      await page.goto(route);
      await expect(page.locator('body')).toHaveCSS('background-color', 'rgb(17, 21, 29)');
      const painted = await page.evaluate(() =>
        [...document.querySelectorAll('main > *, main > * > .wrap, .footer, .chapter, .section')]
          .filter((element) => !element.matches('[data-field]'))
          .map((element) => {
            const style = getComputedStyle(element);
            return {
              element: element.className,
              colour: style.backgroundColor,
              image: style.backgroundImage,
            };
          })
          .filter((item) => item.colour !== 'rgba(0, 0, 0, 0)' || item.image !== 'none'),
      );
      expect(painted, route).toEqual([]);
    }
  });

  test('everything sits on one centre line', async ({ page }, info) => {
    await page.goto('/');
    const padding = { 1440: 60, 1280: 60, 768: 36, 390: 22, 360: 22 }[width(info)];
    await expect(page.locator('main .wrap').first()).toHaveCSS('padding-left', `${padding}px`);
    const off = await page.evaluate(() => {
      const middle = document.documentElement.clientWidth / 2;
      return [
        '.hero__title',
        '.hero__moment',
        '.hero__sub',
        '.hero__ctas',
        '.chapter__head',
        '.perspective__tabs',
        '.fact-demo',
        '.process__n',
        '.clarity-card',
        '.timer__dial',
        '.philosophy__title',
        '.resolve__copy',
        '.chapter__actions',
        '.plans',
      ].map((selector) => {
        const box = document.querySelector(selector).getBoundingClientRect();
        return [selector, Math.round(Math.abs(box.left + box.width / 2 - middle))];
      });
    });
    for (const [selector, distance] of off) {
      expect(distance, selector).toBeLessThanOrEqual(2);
    }
    const wraps = await page.evaluate(() =>
      [...document.querySelectorAll('main .wrap')].map((wrap) => {
        // The container's content is 1240px wide at most, inside its padding.
        const style = getComputedStyle(wrap);
        return (
          parseFloat(style.maxWidth) -
          parseFloat(style.paddingLeft) -
          parseFloat(style.paddingRight)
        );
      }),
    );
    expect(new Set(wraps)).toEqual(new Set([1240]));
    // No split hero: the title, the moment and the buttons share one column.
    const lefts = await page.evaluate(() =>
      ['.hero__title', '.hero__sub', '.hero__body'].map(
        (selector) => getComputedStyle(document.querySelector(selector)).textAlign,
      ),
    );
    expect(lefts).toEqual(['center', 'center', 'center']);
    // The footer's wordmark fits the screen, centred.
    const word = await page.locator('.footer__word').evaluate((element) => {
      const range = document.createRange();
      range.selectNodeContents(element);
      const box = range.getBoundingClientRect();
      return { left: box.left, right: box.right, width: document.documentElement.clientWidth };
    });
    expect(word.left).toBeGreaterThanOrEqual(0);
    expect(word.right).toBeLessThanOrEqual(word.width);
    expect(Math.abs((word.left + word.right) / 2 - word.width / 2)).toBeLessThanOrEqual(4);
  });
});

test.describe('the Thought Field', () => {
  const THOUGHTS = [
    'Did I say something wrong?',
    'Maybe they’re busy.',
    'Was that weird?',
    'Should I follow up?',
    'Maybe I’m overthinking.',
    'Why did they say it like that?',
    'Did something change?',
    'What if I misunderstood?',
    'I should have said something else.',
    'Maybe it’s nothing.',
    'Do they still want to meet?',
    'Should I ask?',
    'Did I miss something?',
    'What am I supposed to think?',
    'Maybe there’s another explanation.',
    'Why can’t I stop thinking about this?',
  ];
  const watchThree = (page) => {
    const three = [];
    page.on(
      'request',
      (request) => request.url().includes('/vendor/three/') && three.push(request.url()),
    );
    return three;
  };
  const field = (page) => page.locator('[data-field="page"]');
  const data = (page, key) => field(page).evaluate((layer, k) => Number(layer.dataset[k]), key);
  /** Where every thought is on screen. */
  const positions = (page) =>
    page.$$eval('[data-field="page"] [data-thought]', (elements) =>
      elements.map((element) => {
        const box = element.getBoundingClientRect();
        return [box.x, box.y];
      }),
    );
  const moved = (a, b) =>
    a.reduce((sum, [x, y], i) => sum + Math.hypot(x - b[i][0], y - b[i][1]), 0) / a.length;

  test('sixteen thoughts around one moment, decorative to screen readers', async ({ page }) => {
    await page.goto('/');
    const layer = field(page);
    await expect(layer).toHaveAttribute('aria-hidden', 'true');
    await expect(layer.locator('[data-thought]')).toHaveText(THOUGHTS);
    await expect(layer.locator('[data-moment]')).toContainText('Seen 8:42 PM');
    await expect(layer.locator('[data-moment]')).toContainText(
      'You: Hey, are we still meeting today?',
    );
    // What it shows is described once, for screen readers.
    await expect(page.locator('.hero .visually-hidden')).toContainText('Around the message');
    // It never takes a tap or a click away from the page.
    await expect(layer).toHaveCSS('pointer-events', 'none');
  });

  test('the opening forms the field over about nine seconds, and it keeps moving', async ({
    page,
  }) => {
    test.setTimeout(90000);
    // The first frame's state, noted in the page as it's drawn (the opening starts there,
    // however long the page took to load).
    await page.addInitScript(() => {
      new MutationObserver((changes, observer) => {
        for (const change of changes) {
          if (change.attributeName === 'data-intro' && change.target.dataset.field === 'page') {
            window.firstIntro = Number(change.target.dataset.intro);
            observer.disconnect();
            return;
          }
        }
      }).observe(document, { attributes: true, subtree: true, attributeFilter: ['data-intro'] });
    });
    await page.goto('/');
    await expect(page.locator('html')).toHaveClass(/field-live/);
    // A quiet moment first: the message, then the thoughts arrive.
    await expect.poll(() => page.evaluate(() => window.firstIntro)).toBeDefined();
    expect(await page.evaluate(() => window.firstIntro)).toBeLessThan(0.05);
    await expect.poll(() => data(page, 'intro'), { timeout: 30000 }).toBe(1);
    // Then the field steps back and the headline becomes the focus.
    await expect(page.locator('html')).toHaveClass(/field-focus/);
    // Once the headline has had its moment, every prominent thought is readable in the hero.
    await page.waitForTimeout(2200);
    const shown = await page.$$eval('[data-field="page"] .thought--t1', (elements) =>
      elements
        .filter((element) => element.offsetParent !== null)
        .map((element) => Number(getComputedStyle(element).opacity)),
    );
    expect(shown.length).toBeGreaterThan(3);
    expect(Math.min(...shown)).toBeGreaterThan(0.8);
    // And it never stands still.
    const a = await positions(page);
    await page.waitForTimeout(1500);
    expect(moved(a, await positions(page))).toBeGreaterThan(1);
    // The message sits on the centre line.
    const centre = await page.locator('[data-field="page"] [data-moment]').evaluate((element) => {
      const box = element.getBoundingClientRect();
      return Math.abs(box.left + box.width / 2 - document.documentElement.clientWidth / 2);
    });
    expect(centre).toBeLessThanOrEqual(3);
  });

  test('every thought stays whole on screen in the hero', async ({ page }) => {
    test.setTimeout(90000);
    await page.goto('/');
    await expect.poll(() => data(page, 'intro'), { timeout: 30000 }).toBe(1);
    const cut = await page.$$eval('[data-field="page"] [data-thought]', (elements) =>
      elements
        .filter(
          (element) =>
            element.offsetParent !== null && Number(getComputedStyle(element).opacity) > 0.45,
        )
        .map((element) => [element.textContent, element.getBoundingClientRect()])
        .filter(([, box]) => box.left < 0 || box.right > document.documentElement.clientWidth)
        .map(([text]) => text),
    );
    expect(cut).toEqual([]);
  });

  /** Waits until the field has drawn two more frames, then reads its state. */
  const settledState = async (page) => {
    const frames = await data(page, 'frames');
    await expect.poll(() => data(page, 'frames')).toBeGreaterThan(frames + 1);
    return data(page, 'state');
  };

  test('one story through the scroll: from clutter to a resolved picture', async ({ page }) => {
    test.setTimeout(240000);
    await page.goto('/');
    await expect.poll(() => data(page, 'frames')).toBeGreaterThan(0);
    // One ScrollTrigger on the whole page, and nothing else reads the scroll for itself.
    expect(await page.evaluate(() => window.nobodyGetsMeStory.triggers)).toBe(1);
    expect(await page.evaluate(() => window.ScrollTrigger.getAll().length)).toBe(1);
    // The brief's map: 0–15% forms, 15–30% readings, 30–45% facts, 45–65% the process,
    // 65–85% the card, 85–100% resolved. Each band brings its state in and holds it.
    const expected = [
      [0, 0, 0],
      [0.15, 0, 0.05],
      [0.25, 0.97, 1],
      [0.3, 1, 1.02],
      [0.4, 1.97, 2],
      [0.45, 2, 2.02],
      [0.55, 3, 3],
      [0.65, 3, 3.05],
      [0.75, 4, 4],
      [0.85, 4, 4.02],
      [0.89, 4.99, 5],
      [0.92, 5, 5.02],
      [1, 5.99, 6],
    ];
    const states = [];
    for (const [share, low, high] of expected) {
      await storyAt(page, share);
      const state = await settledState(page);
      expect(state, `at ${share}`).toBeGreaterThanOrEqual(low);
      expect(state, `at ${share}`).toBeLessThanOrEqual(high);
      states.push(state);
    }
    for (let i = 1; i < states.length; i++) {
      expect(states[i]).toBeGreaterThanOrEqual(states[i - 1]);
    }
    // The same both ways: back up to the facts, and it's the facts again.
    await storyAt(page, 0.4);
    expect(await settledState(page)).toBeCloseTo(2, 1);
    // The story's landmarks, in order: each chapter's place on the timeline, and the card's.
    const knots = await page.evaluate(() => window.nobodyGetsMeStory.knots);
    expect(knots.map(([, progress]) => progress)).toEqual([
      0, 0.15, 0.3, 0.45, 0.65, 0.675, 0.85, 0.92, 1,
    ]);
    for (let i = 1; i < knots.length; i++) {
      expect(knots[i][0]).toBeGreaterThan(knots[i - 1][0]);
    }
    // Each chapter's stage is on screen, at the middle of its band.
    const centres = await page.evaluate(() => {
      const story = window.nobodyGetsMeStory;
      const at = (selector) => {
        const box = document.querySelector(selector).getBoundingClientRect();
        return story.progressAt(box.top + window.scrollY + box.height / 2 - innerHeight / 2);
      };
      return {
        meanings: at('[data-perspective] .perspective__stage'),
        facts: at('[data-fact-demo]'),
        steps: Object.entries(story.marks)
          .filter(([name]) => name.startsWith('step-'))
          .map(([, mark]) => mark.at),
        pause: at('.pause'),
        philosophy: at('.philosophy'),
        final: at('.resolve'),
        pricing: story.progressAt(
          document.querySelector('.pricing-preview').getBoundingClientRect().top +
            window.scrollY -
            innerHeight,
        ),
      };
    });
    expect(centres.meanings).toBeGreaterThan(0.2);
    expect(centres.meanings).toBeLessThan(0.3);
    expect(centres.facts).toBeGreaterThan(0.33);
    expect(centres.facts).toBeLessThan(0.45);
    expect(centres.steps).toHaveLength(4);
    for (const mark of centres.steps) {
      expect(mark).toBeGreaterThanOrEqual(0.45);
      expect(mark).toBeLessThanOrEqual(0.65);
    }
    // The pause and the philosophy take the stretch after the card, then the final call.
    expect(centres.pause).toBeGreaterThan(0.85);
    expect(centres.pause).toBeLessThan(0.92);
    expect(centres.philosophy).toBeGreaterThan(centres.pause);
    expect(centres.philosophy).toBeLessThan(0.92);
    expect(centres.final).toBeCloseTo(1, 2);
    // Pricing only comes into view once the story has ended.
    expect(centres.pricing).toBeGreaterThan(0.99);
    // The statements rise in from the story, inside the pause-and-philosophy stretch.
    const statements = await page.evaluate(() =>
      Object.entries(window.nobodyGetsMeStory.marks)
        .filter(([name]) => name.startsWith('statement-'))
        .map(([, mark]) => mark.at),
    );
    expect(statements).toHaveLength(5);
    for (const mark of statements) {
      expect(mark).toBeGreaterThan(0.85);
      expect(mark).toBeLessThan(0.92);
    }
    await storyAt(page, Math.max(...statements) + 0.002);
    await expect(page.locator('.statements li.is-in')).toHaveCount(5);
    await storyAt(page, Math.min(...statements) - 0.004);
    await expect(page.locator('.statements li.is-in')).toHaveCount(0);
    // One thing is held on screen, and only while it assembles: the Clarity Card.
    const pinned = await page.evaluate(() =>
      [...document.querySelectorAll('main *')]
        .filter((element) => getComputedStyle(element).position === 'sticky')
        .map((element) => element.className),
    );
    expect(pinned).toEqual(['runway__pin']);
  });

  test('the Clarity Card assembles inside 65–85% of the story, held on screen', async ({
    page,
  }) => {
    test.setTimeout(240000);
    await page.goto('/');
    const clarity = page.locator('[data-clarity]');
    const look = () =>
      clarity.evaluate((element) => {
        const card = element.querySelector('.clarity-card');
        const box = card.getBoundingClientRect();
        const nav = document.querySelector('[data-nav]').getBoundingClientRect().bottom;
        return {
          card: Number(getComputedStyle(card).opacity),
          rows: [...element.querySelectorAll('[data-card-row]')].map((row) =>
            Number(getComputedStyle(row).opacity),
          ),
          assembling: element.classList.contains('is-assembling'),
          // Whole on screen, below the navigation.
          whole: box.top >= nav - 1 && box.bottom <= innerHeight + 1,
        };
      });
    const at = async (share) => {
      await storyAt(page, share);
      await page.waitForTimeout(100);
      return look();
    };
    // Not before 65%: no card yet.
    let state = await at(0.64);
    expect(state.card).toBe(0);
    expect(Math.max(...state.rows)).toBe(0);
    // 68–71%: the outline, still empty.
    state = await at(0.705);
    expect(state.card).toBeGreaterThan(0.6);
    expect(state.rows[0]).toBe(0);
    expect(state.whole).toBe(true);
    // 71–74%: the situation, then the feeling.
    state = await at(0.739);
    expect(state.rows[0]).toBe(1);
    expect(state.rows[1]).toBeGreaterThan(0.9);
    expect(state.rows[2]).toBe(0);
    // 74–77%: what's known; the assumption, separately.
    state = await at(0.759);
    expect(state.rows[2]).toBe(1);
    expect(state.rows[3]).toBeGreaterThan(0);
    expect(state.rows[3]).toBeLessThan(1);
    state = await at(0.769);
    expect(state.rows[3]).toBeGreaterThan(0.5);
    expect(state.rows[4]).toBe(0);
    state = await at(0.774);
    expect(state.rows[3]).toBe(1);
    // 77–80%: another perspective, what matters. 80–83%: the next step, last.
    state = await at(0.799);
    expect(state.rows[4]).toBe(1);
    expect(state.rows[5]).toBeGreaterThan(0.99);
    expect(state.rows[6]).toBe(0);
    state = await at(0.803);
    expect(state.rows[5]).toBe(1);
    expect(state.rows[6]).toBeLessThan(0.5);
    expect(state.assembling).toBe(true);
    expect(state.whole).toBe(true);
    // 83–85%: it settles into the finished card, and stays there to be read.
    state = await at(0.85);
    expect(state.rows).toEqual([1, 1, 1, 1, 1, 1, 1]);
    expect(state.assembling).toBe(false);
    expect(state.whole).toBe(true);
    // Held a little longer once it's done, so the finished card can be read.
    const held = await page.evaluate(() => window.nobodyGetsMeStory.held);
    state = await at(Math.min(0.858, held.to - 0.002));
    expect(state.whole).toBe(true);
    await expect(clarity).toHaveAttribute('data-assembled', 'true');
    // And back: scrolling up takes it apart the same way.
    state = await at(0.741);
    expect(state.rows.slice(0, 2)).toEqual([1, 1]);
    expect(state.rows[6]).toBe(0);
    expect(state.assembling).toBe(true);
    // The hold really covers the band on this screen: from before the outline to after it's done.
    const hold = await page.evaluate(() => window.nobodyGetsMeStory.held);
    expect(hold.from).toBeLessThanOrEqual(0.68);
    expect(hold.to).toBeGreaterThanOrEqual(0.85);
  });

  test('on a short laptop window the held card is still whole', async ({ browser }, info) => {
    test.skip(info.project.name !== 'desktop-1440', 'one short-window check');
    test.setTimeout(120000);
    // A 1366 × 768 laptop leaves Chrome about 650px of page.
    const context = await browser.newContext({ viewport: { width: 1366, height: 650 } });
    const page = await context.newPage();
    await page.goto('/');
    for (const share of [0.7, 0.78, 0.82, 0.85]) {
      await storyAt(page, share);
      const box = await page.locator('.clarity-card').evaluate((element) => {
        const rect = element.getBoundingClientRect();
        const nav = document.querySelector('[data-nav]').getBoundingClientRect().bottom;
        return { top: rect.top, bottom: rect.bottom, nav, height: innerHeight };
      });
      expect(box.top, `at ${share}`).toBeGreaterThanOrEqual(box.nav - 1);
      expect(box.bottom, `at ${share}`).toBeLessThanOrEqual(box.height + 1);
    }
    await context.close();
  });

  test('a refresh or a link to a chapter lands on the right state at once', async ({ page }) => {
    test.setTimeout(240000);
    await page.goto('/');
    await storyAt(page, 0.58);
    const before = await settledState(page);
    // A refresh at mid-scroll: no flight from the top, the scene is straight there.
    await page.reload();
    await expect.poll(() => data(page, 'state'), { timeout: 15000 }).toBeCloseTo(before, 1);
    const progress = await page.evaluate(() => window.nobodyGetsMeStory);
    expect(progress.progress).toBeCloseTo(0.58, 2);
    expect(progress.progress).toBe(progress.target);
    // A link straight to a chapter.
    await page.goto('/#card-title');
    await expect.poll(() => data(page, 'frames')).toBeGreaterThan(0);
    await expect
      .poll(() =>
        page.evaluate(
          () =>
            window.nobodyGetsMeStory.progress - window.nobodyGetsMeStory.progressAt(window.scrollY),
        ),
      )
      .toBeCloseTo(0, 3);
    expect(await page.evaluate(() => window.nobodyGetsMeStory.progress)).toBeGreaterThan(0.6);
  });

  test('back and forward land on the right state at once', async ({ page }) => {
    test.setTimeout(240000);
    await page.goto('/');
    await storyAt(page, 0.42);
    const facts = await settledState(page);
    await page.goto('/pricing');
    await page.goBack();
    await expect(page).toHaveURL(/\/$/);
    await expect(field(page)).toBeAttached();
    await expect.poll(() => data(page, 'frames')).toBeGreaterThan(0);
    await expect
      .poll(() =>
        page.evaluate(
          () =>
            window.nobodyGetsMeStory.progress - window.nobodyGetsMeStory.progressAt(window.scrollY),
        ),
      )
      .toBeCloseTo(0, 2);
    await expect.poll(() => data(page, 'state'), { timeout: 30000 }).toBeCloseTo(facts, 0);
    await page.goForward();
    await expect(page).toHaveURL(/\/pricing$/);
  });

  test('thoughts never cover the page’s words, controls or cards', async ({ page }) => {
    test.setTimeout(360000);
    await page.goto('/');
    await expect.poll(() => data(page, 'intro'), { timeout: 30000 }).toBe(1);
    const overlaps = () =>
      page.evaluate(() => {
        const visible = (element) => Number(getComputedStyle(element).opacity) > 0.05;
        const thoughts = [
          ...document.querySelectorAll(
            '[data-field="page"] [data-thought], [data-field="page"] [data-scenario-thought]',
          ),
        ].filter(visible);
        const skip = '.field, .hero__moment, .resolve__moment, .visually-hidden, [hidden]';
        const boxes = [
          ...document.querySelectorAll(
            'main a, main button, main [role="tab"], main .reading, main .pstage__message, main .pstage__next, main .tile, main .bin, main .clarity-card, main .plan, main .timer__dial, main .process__n',
          ),
        ];
        const text = [
          ...document.querySelectorAll('main h1, main h2, main h3, main h4, main p, main dd'),
        ];
        // Only what can be seen: not hidden, and not faded right out (a card row yet to come).
        const seen = (element) => {
          for (let at = element; at && at !== document.body; at = at.parentElement) {
            const style = getComputedStyle(at);
            if (style.visibility === 'hidden' || Number(style.opacity) < 0.03) {
              return false;
            }
          }
          return true;
        };
        const rects = [];
        for (const element of [...boxes, ...text]) {
          if (element.closest(skip) || !element.getClientRects().length || !seen(element)) {
            continue;
          }
          const range = document.createRange();
          range.selectNodeContents(element);
          const list = boxes.includes(element)
            ? [element.getBoundingClientRect()]
            : [...range.getClientRects()];
          for (const rect of list) {
            if (rect.width && rect.height && rect.bottom > 0 && rect.top < innerHeight) {
              rects.push({ rect, what: element.className || element.tagName });
            }
          }
        }
        const nav = document.querySelector('[data-nav]').getBoundingClientRect();
        rects.push({ rect: nav, what: 'nav' });
        const found = [];
        for (const thought of thoughts) {
          const a = thought.getBoundingClientRect();
          for (const { rect: b, what } of rects) {
            const x = Math.min(a.right, b.right) - Math.max(a.left, b.left);
            const y = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
            if (x > 1 && y > 1) {
              found.push(`${thought.textContent} over ${what}`);
            }
          }
        }
        return found;
      });
    const seen = [];
    for (let share = 0; share <= 1.0001; share += 0.025) {
      await storyAt(page, Math.min(1, share));
      await settledState(page);
      await page.waitForTimeout(120);
      const found = await overlaps();
      if (found.length) {
        seen.push(`${share.toFixed(3)}: ${found.join('; ')}`);
      }
    }
    expect(seen).toEqual([]);
  });

  test('phones: the headline, the message, the tagline and both buttons on the first screen', async ({
    page,
  }, info) => {
    test.skip(width(info) >= 768, 'phones');
    await page.goto('/');
    const first = await page.evaluate(() => {
      const bottom = (selector) => document.querySelector(selector).getBoundingClientRect().bottom;
      return {
        height: innerHeight,
        title: bottom('.hero__title'),
        moment: bottom('.hero__moment'),
        tagline: bottom('.hero__sub'),
        start: bottom('.hero__ctas .btn--primary'),
        how: bottom('.hero__ctas .btn--ghost'),
        body: parseFloat(getComputedStyle(document.querySelector('.hero__body')).fontSize),
        headline: parseFloat(getComputedStyle(document.querySelector('.hero__title')).fontSize),
        overflow: document.documentElement.scrollWidth - innerWidth,
      };
    });
    for (const key of ['title', 'moment', 'tagline', 'start', 'how']) {
      expect(first[key], key).toBeLessThanOrEqual(first.height);
    }
    // Nothing shrunk to make it fit.
    expect(first.body).toBeGreaterThanOrEqual(16);
    expect(first.headline).toBeGreaterThanOrEqual(48);
    expect(first.overflow).toBe(0);
    // Start Free comes straight after the tagline; the longer copy follows the buttons.
    const order = await page.evaluate(() =>
      ['.hero__sub', '.hero__ctas', '.hero__body'].map(
        (selector) => document.querySelector(selector).getBoundingClientRect().top,
      ),
    );
    expect(order[0]).toBeLessThan(order[1]);
    expect(order[1]).toBeLessThan(order[2]);
    // And all sixteen thoughts are there around the message.
    await expect.poll(() => data(page, 'intro'), { timeout: 30000 }).toBe(1);
    const shown = await page.$$eval(
      '[data-field="page"] [data-thought]',
      (elements) =>
        elements.filter((element) => Number(getComputedStyle(element).opacity) > 0.3).length,
    );
    expect(shown).toBe(16);
    // With the browser's own bars taking some of the screen, Start Free is still there.
    const context = await page
      .context()
      .browser()
      .newContext({
        ...info.project.use,
        viewport: { width: width(info), height: width(info) === 390 ? 664 : 680 },
      });
    const short = await context.newPage();
    await short.goto('/');
    const start = await short.evaluate(() => ({
      bottom: document.querySelector('.hero__ctas .btn--primary').getBoundingClientRect().bottom,
      height: innerHeight,
    }));
    expect(start.bottom).toBeLessThanOrEqual(start.height);
    await context.close();
  });

  test('the resolution: a few calm thoughts, in order, around the last call to action', async ({
    page,
  }) => {
    await page.goto('/');
    await storyAt(page, 1);
    await expect.poll(() => data(page, 'state')).toBeGreaterThanOrEqual(5.95);
    await page.waitForTimeout(1200);
    const lit = await page.$$eval('[data-field="page"] [data-thought]', (elements) =>
      elements
        .filter(
          (element) =>
            element.offsetParent !== null && Number(getComputedStyle(element).opacity) > 0.5,
        )
        .map((element) => element.textContent),
    );
    expect(lit.length).toBeGreaterThanOrEqual(4);
    expect(lit.length).toBeLessThanOrEqual(6);
    await expect(page.locator('.resolve .btn--xl')).toBeVisible();
    await expect(page.locator('.resolve .btn--xl')).toHaveText('Start Free');
  });

  test('larger screens: one WebGL layer of particles and lines, through the same camera', async ({
    page,
  }, info) => {
    test.skip(width(info) < 768, 'phones move the thoughts without WebGL');
    test.setTimeout(120000);
    const three = watchThree(page);
    await page.goto('/');
    await expect(field(page)).toHaveClass(/has-gl/, { timeout: 45000 });
    await expect(page.locator('canvas')).toHaveCount(1);
    expect(three.length).toBeGreaterThan(0);
    const frames = () =>
      page.locator('[data-field-gl]').evaluate((canvas) => Number(canvas.dataset.frames ?? 0));
    const first = await frames();
    await expect.poll(frames, { timeout: 30000 }).toBeGreaterThan(first);
  });

  test('the drawing buffer is capped at 1.5 times', async ({ browser }, info) => {
    test.skip(info.project.name !== 'desktop-1440', 'one high-density check');
    test.setTimeout(120000);
    const context = await browser.newContext({
      viewport: { width: 1440, height: 900 },
      deviceScaleFactor: 2,
    });
    const page = await context.newPage();
    await page.goto('/');
    await expect(page.locator('[data-field="page"]')).toHaveClass(/has-gl/, { timeout: 45000 });
    const ratio = () =>
      page.locator('[data-field-gl]').evaluate((canvas) => canvas.width / canvas.clientWidth);
    await expect.poll(ratio, { timeout: 30000 }).toBeGreaterThan(1.4);
    expect(await ratio()).toBeLessThanOrEqual(1.5);
    await context.close();
  });

  test('a new screen density redraws the particles sharp, without restarting', async ({
    page,
  }, info) => {
    test.skip(info.project.name !== 'desktop-1440', 'one density check');
    test.setTimeout(120000);
    await page.goto('/');
    await expect(field(page)).toHaveClass(/has-gl/, { timeout: 45000 });
    await expect.poll(() => data(page, 'intro'), { timeout: 30000 }).toBe(1);
    await storyAt(page, 0.3);
    const canvas = page.locator('[data-field-gl]');
    const buffer = () =>
      canvas.evaluate((element) => ({
        width: element.width,
        css: element.clientWidth,
        ratio: element.dataset.ratio,
        frames: Number(element.dataset.frames),
      }));
    expect((await buffer()).width).toBe(1440);
    const cdp = await page.context().newCDPSession(page);
    const density = (deviceScaleFactor) =>
      cdp.send('Emulation.setDeviceMetricsOverride', {
        width: 1440,
        height: 900,
        deviceScaleFactor,
        mobile: false,
      });
    // Onto a denser screen: drawn again at 1.5 times (the cap), from where the story is.
    await density(2);
    await expect.poll(async () => (await buffer()).width).toBe(2160);
    expect((await buffer()).ratio).toBe('1.5');
    expect(await data(page, 'intro')).toBe(1);
    expect(await data(page, 'progress')).toBeCloseTo(0.3, 2);
    await expect(page.locator('html')).toHaveClass(/field-focus/);
    // Held by the pause control, it's still drawn again, and nothing moves. (Measured by each
    // thought's centre: text is set again at the new density, so its edges can shift a pixel.)
    const centres = () =>
      page.$$eval('[data-field="page"] [data-thought]', (elements) =>
        elements.map((element) => {
          const box = element.getBoundingClientRect();
          return [box.x + box.width / 2, box.y + box.height / 2];
        }),
      );
    await page.locator('[data-motion-toggle]:visible').click();
    await page.waitForTimeout(300);
    const held = await centres();
    const frames = (await buffer()).frames;
    await density(1.25);
    await expect.poll(async () => (await buffer()).width).toBe(1800);
    expect((await buffer()).frames).toBeGreaterThan(frames);
    // Within the pixel grid of the new density, and the moment between the last frame and the hold.
    expect(moved(held, await centres())).toBeLessThan(2);
    await density(1);
    await expect.poll(async () => (await buffer()).width).toBe(1440);
    await cdp.send('Emulation.clearDeviceMetricsOverride');
  });

  test('phones: the same thoughts and motion, without WebGL or Three.js', async ({
    page,
  }, info) => {
    test.skip(width(info) >= 768, 'phones only');
    const three = watchThree(page);
    await page.goto('/');
    await expect(page.locator('html')).toHaveClass(/field-live/);
    await page.waitForTimeout(3000);
    await expect(field(page)).not.toHaveClass(/has-gl/);
    await expect(page.locator('canvas')).toHaveCount(1);
    expect(
      await page.locator('[data-field-gl]').evaluate((canvas) => canvas.width),
    ).toBeLessThanOrEqual(300);
    expect(three).toEqual([]);
    // All sixteen, packed in rows above and below the message.
    const shown = await page.$$eval(
      '[data-field="page"] [data-thought]',
      (elements) => elements.filter((element) => element.offsetParent !== null).length,
    );
    expect(shown).toBe(16);
    const a = await positions(page);
    await page.waitForTimeout(1200);
    expect(moved(a, await positions(page))).toBeGreaterThan(1);
  });

  test('a hidden tab draws nothing', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('html')).toHaveClass(/field-live/);
    await page.evaluate(() => {
      Object.defineProperty(document, 'hidden', { configurable: true, get: () => true });
      document.dispatchEvent(new Event('visibilitychange'));
    });
    await page.waitForTimeout(400);
    const before = await data(page, 'frames');
    await page.waitForTimeout(1200);
    expect(await data(page, 'frames')).toBe(before);
    await page.evaluate(() => {
      Object.defineProperty(document, 'hidden', { configurable: true, get: () => false });
      document.dispatchEvent(new Event('visibilitychange'));
    });
    await expect.poll(() => data(page, 'frames')).toBeGreaterThan(before);
  });

  test('a page hero field rests when it scrolls out of view', async ({ page }) => {
    await page.goto('/vision');
    const hero = page.locator('.page-hero [data-field="hero"]');
    await expect(hero).toHaveClass(/is-live/);
    await expect(hero.locator('[data-thought]')).toHaveCount(16);
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight * 0.5));
    await page.waitForTimeout(600);
    const frames = () => hero.evaluate((layer) => Number(layer.dataset.frames));
    const before = await frames();
    await page.waitForTimeout(1200);
    expect(await frames()).toBe(before);
  });

  test('reduced motion: a still composition, and every demo still works', async ({
    browser,
  }, info) => {
    const context = await browser.newContext({ ...info.project.use, reducedMotion: 'reduce' });
    const page = await context.newPage();
    const three = watchThree(page);
    await page.goto('/');
    await page.waitForTimeout(1500);
    const layer = page.locator('[data-field="page"]');
    await expect(layer).toHaveClass(/field--still/);
    await expect(layer).not.toHaveClass(/has-gl/);
    expect(three).toEqual([]);
    // Nothing moves.
    const a = await positions(page);
    await page.waitForTimeout(1000);
    expect(moved(a, await positions(page))).toBe(0);
    // The card is simply there, not held, the process is lit, and the demos work.
    expect(await page.evaluate(() => window.nobodyGetsMeStory.still)).toBe(true);
    await expect(page.locator('[data-story-space]')).toHaveCSS('height', '0px');
    await expect(page.locator('[data-clarity]').first()).not.toHaveClass(/is-ready/);
    await expect(page.locator('[data-clarity]').first()).toHaveAttribute('data-assembled', 'true');
    await expect(page.locator('[data-process-step].is-on')).toHaveCount(4);
    // The call is simply the whole call, ended, with its card.
    await expect(page.locator('[data-call]')).not.toHaveClass(/is-live/);
    await expect(page.locator('[data-call-status]')).toHaveText('Call ended');
    await expect(page.locator('.call-card')).toHaveCSS('opacity', '1');
    const demo = page.locator('#home-facts');
    await demo.getByRole('button', { name: '“They have read the message.”' }).click();
    await demo.getByRole('button', { name: 'What I know', exact: true }).click();
    await expect(demo.locator('[data-bin="know"] .placed')).toHaveCount(1);
    const selector = page.locator('[data-perspective]');
    await selector.getByRole('tab', { name: 'Feeling left out' }).click();
    await expect(selector.getByRole('tabpanel')).toContainText(
      'You discovered that friends met without you.',
    );
    await expect(layer.locator('[data-scenario-thought]').first()).toHaveText(
      'Why wasn’t I invited?',
    );
    // The hero's underline is simply there, and there's nothing moving to pause.
    expect(
      await page
        .locator('.hero__accent')
        .evaluate((element) => getComputedStyle(element).backgroundSize),
    ).toMatch(/^100%/);
    await expect(page.locator('[data-motion-toggle]:visible')).toHaveCount(0);
    // A closing field is calm, not frozen mid-clutter.
    await page.goto('/about');
    await expect
      .poll(() => page.locator('.field--calm').evaluate((layer) => Number(layer.dataset.state)))
      .toBe(1);
    await context.close();
  });

  test('a pause control holds every moving thing, and lets it go again', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('html')).toHaveClass(/field-live/);
    const toggle = page.locator('[data-motion-toggle]:visible');
    await expect(toggle).toHaveCount(1);
    // One fixed name; aria-pressed says whether motion is held. In the accessibility tree it's
    // "Pause motion", a toggle that's not pressed, and the visible tip isn't read out.
    await expect(toggle).toHaveAccessibleName('Pause motion');
    await expect(toggle).toHaveAttribute('aria-label', 'Pause motion');
    await expect(toggle).toHaveAttribute('aria-pressed', 'false');
    await expect(toggle.locator('[data-motion-tip]')).toHaveAttribute('aria-hidden', 'true');
    await expect(toggle).toMatchAriaSnapshot('- button "Pause motion"');
    // From the keyboard, with its tip shown while it has focus.
    await toggle.focus();
    await expect(toggle.locator('[data-motion-tip]')).toBeVisible();
    await expect(toggle.locator('[data-motion-tip]')).toHaveText('Pause motion');
    await page.keyboard.press('Enter');
    await expect(toggle).toHaveAttribute('aria-pressed', 'true');
    // Pressed: the same name, now pressed; only the visible tip says what it will do next.
    await expect(toggle).toHaveAccessibleName('Pause motion');
    await expect(toggle).toHaveAttribute('aria-label', 'Pause motion');
    await expect(toggle).toMatchAriaSnapshot('- button "Pause motion" [pressed]');
    await expect(toggle.locator('[data-motion-tip]')).toHaveText('Resume motion');
    await expect(page.locator('html')).toHaveClass(/motion-paused/);
    await page.waitForTimeout(300);
    const held = await data(page, 'frames');
    const a = await positions(page);
    await page.waitForTimeout(1200);
    expect(await data(page, 'frames')).toBe(held);
    expect(moved(a, await positions(page))).toBe(0);
    // Looping animations hold too.
    await expect(page.locator('.tile__face').first()).toHaveCSS('animation-play-state', 'paused');
    // So does the story: scrolling on changes nothing, and the field goes with the page.
    // The card's hold lets go, so the page simply scrolls, and the card still to come is
    // there to read, finished and still. Its replay waits until motion is back.
    const before = await page.evaluate(() => window.nobodyGetsMeStory.progress);
    await expect(page.locator('[data-story-space]')).toHaveCSS('height', '0px');
    await page.evaluate(() => window.scrollTo(0, window.nobodyGetsMeStory.scrollFor(0.75)));
    await page.waitForTimeout(500);
    expect(await page.evaluate(() => window.nobodyGetsMeStory.progress)).toBe(before);
    await expect(field(page)).toHaveCSS('position', 'absolute');
    await expect(page.locator('[data-clarity]')).toHaveAttribute('data-assembled', 'true');
    expect(
      await page
        .locator('[data-clarity]')
        .evaluate((element) =>
          [
            element.querySelector('.clarity-card'),
            ...element.querySelectorAll('[data-card-row]'),
          ].map((part) => Number(getComputedStyle(part).opacity)),
        ),
    ).toEqual([1, 1, 1, 1, 1, 1, 1, 1]);
    await expect(page.locator('[data-card-replay]')).toBeDisabled();
    // So are the philosophy's statements, all of them, still: nothing waits for motion.
    await page.locator('.statements').scrollIntoViewIfNeeded();
    expect(
      await page.$$eval('.statements li', (items) =>
        items.map((item) => Number(getComputedStyle(item).opacity)),
      ),
    ).toEqual([1, 1, 1, 1, 1]);
    // Escape puts the control's name away without moving focus.
    await toggle.focus();
    await page.keyboard.press('Escape');
    await expect(toggle.locator('[data-motion-tip]')).toBeHidden();
    await expect(toggle).toBeFocused();
    // Links and demos still work while it's held.
    const selector = page.locator('[data-perspective]');
    await selector.getByRole('tab', { name: 'Mixed signals' }).click();
    await expect(selector.getByRole('tabpanel')).toContainText(
      'Someone’s words and behavior seem inconsistent.',
    );
    // Down past the card, to pricing: what's in the middle of the screen stays put when the
    // card's hold comes back.
    await page.locator('.pricing-preview .plans').scrollIntoViewIfNeeded();
    const middle = () =>
      page.evaluate(() => {
        const element = document.elementFromPoint(innerWidth / 2, innerHeight / 2);
        return {
          text: element?.textContent.trim().slice(0, 40),
          top: element?.getBoundingClientRect().top,
        };
      });
    const inView = await middle();
    await toggle.focus();
    await page.keyboard.press('Space');
    await expect(toggle).toHaveAttribute('aria-pressed', 'false');
    await expect(toggle).toHaveAccessibleName('Pause motion');
    await expect(toggle).toMatchAriaSnapshot('- button "Pause motion"');
    await expect(toggle.locator('[data-motion-tip]')).toHaveText('Pause motion');
    await expect(page.locator('html')).not.toHaveClass(/motion-paused/);
    await expect(field(page)).toHaveCSS('position', 'fixed');
    // It eases on from where it was, to where the page now is, with the card's hold back.
    await expect.poll(() => data(page, 'frames')).toBeGreaterThan(held);
    await expect
      .poll(() =>
        page.evaluate(() => {
          const story = window.nobodyGetsMeStory;
          return story.progress - story.progressAt(window.scrollY);
        }),
      )
      .toBeCloseTo(0, 3);
    const stillInView = await middle();
    expect(stillInView.text).toBe(inView.text);
    expect(Math.abs(stillInView.top - inView.top)).toBeLessThanOrEqual(2);
    await expect
      .poll(() => page.evaluate(() => window.nobodyGetsMeStory.progress))
      .toBeCloseTo(1, 3);
    expect(
      await page.locator('[data-story-space]').evaluate((element) => element.offsetHeight),
    ).toBeGreaterThan(500);
    await expect(page.locator('[data-card-replay]')).toBeEnabled();
    // Reduced motion turned on while the page is open holds everything, as the control does.
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await expect(page.locator('html')).toHaveClass(/motion-paused/);
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await expect(page.locator('html')).not.toHaveClass(/motion-paused/);
  });

  test('the hero still says what the message is, to screen readers', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('html')).toHaveClass(/field-live/);
    const still = page.locator('.hero .moment--static');
    await expect(still).toHaveCSS('visibility', 'visible');
    await expect(still).toContainText('You: Hey, are we still meeting today?');
  });

  test('the slabs and the Parallax Gate are gone; the mark stays', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('[data-gate], .gate-still, [data-shift], .shift-still')).toHaveCount(
      0,
    );
    await expect(page.locator('.brand .mark').first()).toBeVisible();
  });
});

test.describe('other pages', () => {
  test('How It Works gives the perspective selector the same room as the homepage', async ({
    page,
  }) => {
    await page.goto('/');
    const home = await page
      .locator('.perspective__stage')
      .evaluate((element) => element.getBoundingClientRect().width);
    await page.goto('/how-it-works');
    const how = await page
      .locator('.perspective__stage')
      .evaluate((element) => element.getBoundingClientRect().width);
    expect(Math.abs(how - home)).toBeLessThanOrEqual(1);
    // No two of its cards overlap.
    const overlaps = await page.locator('[data-panel="read"]').evaluate((panel) => {
      const boxes = [
        ...panel.querySelectorAll('.pstage__message, .reading-slot, .pstage__next'),
      ].map((part) => part.getBoundingClientRect());
      let count = 0;
      for (let i = 0; i < boxes.length; i++) {
        for (let j = i + 1; j < boxes.length; j++) {
          const a = boxes[i];
          const b = boxes[j];
          if (a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom) {
            count += 1;
          }
        }
      }
      return count;
    });
    expect(overlaps).toBe(0);
  });

  test('How It Works: six stages, the same demo and card as the homepage', async ({ page }) => {
    await page.goto('/how-it-works');
    const stages = await page.locator('main h2').allTextContents();
    expect(stages.slice(0, 6)).toEqual([
      'Tell the story.',
      'Identify feelings and needs.',
      'Separate facts from assumptions.',
      'Explore other perspectives.',
      'Consider a next step.',
      'Create a Clarity Card.',
    ]);
    await expect(page.locator('#how-facts [data-statement]')).toHaveCount(5);
    await expect(page.locator('[data-card-row]').first()).toContainText(
      'They cancelled plans at the last minute.',
    );
    await expect(page.getByText('Illustrative example').first()).toBeVisible();
  });

  test('Vision: the five principles', async ({ page }) => {
    await page.goto('/vision');
    await expect(page.locator('.principles h3')).toHaveText([
      'Clarity before reaction.',
      'Facts deserve to be separated from assumptions.',
      'Another perspective creates room to think.',
      'People remain in control of their choices.',
      'Technology should support self-trust.',
    ]);
    await expect(page.locator('.page-hero [data-field="hero"] [data-thought]')).toHaveCount(16);
    await expect(page.locator('[data-stories] li')).toHaveCount(4);
    // The thinking habits the app can name, word for word from its own list.
    await expect(page.locator('.habits strong')).toHaveText([
      'Guessing their thoughts',
      'Predicting the ending',
      'Jumping to the worst',
      'Always or never',
      'Taking it personally',
      'All or nothing',
      'Feelings as facts',
      'Should rules',
    ]);
  });

  test('Pricing: Free and Plus, the app’s prices, and nothing to buy', async ({ page }) => {
    await page.goto('/pricing');
    await expect(page.locator('h1')).toHaveText('Make room for a little more clarity.');
    const plans = page.locator('.plans');
    await expect(plans).toContainText('$0');
    await expect(plans).toContainText('2 Clarity Sessions, by chat or call.');
    await expect(plans).toContainText('Chats up to 8 replies. Calls up to 2 minutes.');
    // The free sessions are a one-time trial: nothing about them is monthly.
    await expect(page.locator('.plan:not(.plan--plus)')).not.toContainText(/month/i);
    await expect(page.locator('.pricing-notes')).toContainText('They don’t renew.');
    await expect(plans).toContainText('$5.99');
    await expect(plans).toContainText('$39.99');
    await expect(plans).not.toContainText(/unlimited|trial|discount/i);
    await expect(page.locator('.plan--plus a, .plan--plus button')).toHaveCount(0);
    await expect(page.locator('.plan--plus')).toContainText('isn’t available to buy yet');
  });

  test('FAQ: every group, and answers open and close', async ({ page }) => {
    await page.goto('/faq');
    await expect(page.locator('.faq-group > h2')).toHaveText([
      'Product',
      'Experience',
      'Privacy',
      'Pricing',
      'Safety',
    ]);
    await expect(page.locator('.faq__q')).toHaveCount(20);
    const question = page.getByRole('button', { name: 'What is a Clarity Card?' });
    const answer = page.locator(`#${await question.getAttribute('aria-controls')}`);
    await expect(answer).toBeHidden();
    await question.click();
    await expect(question).toHaveAttribute('aria-expanded', 'true');
    await expect(answer).toBeVisible();
    await expect(answer).toContainText('under a minute');
    await question.click();
    await expect(question).toHaveAttribute('aria-expanded', 'false');
    await expect(answer).toBeHidden();
    await page.getByRole('button', { name: 'What happens if I need urgent help?' }).click();
    await expect(page.getByRole('link', { name: '988' }).first()).toBeVisible();
  });

  test('Privacy, Terms and Contact are published, with a way to reach us', async ({ page }) => {
    const email = 'g3034422@gmail.com';
    await page.goto('/privacy');
    await expect(page.locator('h1')).toHaveText('Your thoughts deserve to be handled with care.');
    await expect(page.locator('.page-hero')).toContainText('Effective December 27, 2026.');
    await expect(page.locator('.notice')).toHaveCount(0);
    const privacy = page.locator('main');
    for (const provider of ['Anthropic', 'Cartesia', 'Cloudflare', 'Google Firebase']) {
      await expect(privacy).toContainText(provider);
    }
    await expect(privacy).toContainText('Information Commissioner’s Office');
    await expect(privacy.locator(`a[href="mailto:${email}"]`).first()).toBeVisible();
    // Encryption is claimed only for history on every device, which is end to end encrypted.
    await expect(privacy).toContainText('History on every device is end to end encrypted');
    await expect(privacy).not.toContainText(
      /never sold|100% secure|completely private|fully secure/i,
    );
    // The footer's link lands on the steps, which send people into the app to log in.
    await page.locator('footer').getByRole('link', { name: 'Delete your account' }).click();
    await expect(page).toHaveURL(/\/privacy#delete-your-account$/);
    await expect(page.locator('#delete-your-account')).toBeInViewport();
    await expect(page.locator('.legal ol li')).toHaveCount(3);
    await expect(page.locator('.legal ol a')).toHaveAttribute('href', /\/auth\/log-in$/);
    await page.goto('/terms');
    await expect(page.locator('.page-hero')).toContainText('Effective December 27, 2026.');
    await expect(page.locator('.notice')).toHaveCount(0);
    const terms = page.locator('main');
    await expect(terms).toContainText('It isn’t therapy');
    await expect(terms).toContainText('It isn’t for emergencies.');
    await expect(terms).toContainText('Every account gets 2 free Clarity Sessions, once');
    await expect(terms).toContainText('A free chat goes up to 8 replies');
    await expect(terms).toContainText('A free call lasts up to 2 minutes.');
    await expect(terms).toContainText('isn’t available to buy yet');
    await expect(terms.locator(`a[href="mailto:${email}"]`)).toHaveCount(1);
    await page.goto('/contact');
    await expect(page.locator('h1')).toHaveText('Let’s talk.');
    await expect(page.locator('.notice')).toHaveCount(0);
    await expect(page.getByRole('link', { name: email })).toHaveAttribute(
      'href',
      `mailto:${email}`,
    );
    await expect(page.getByRole('heading', { name: 'If you need help now' })).toBeVisible();
    await expect(page.getByRole('link', { name: '988' }).first()).toBeVisible();
    await expect(page.locator('form')).toHaveCount(0);
  });
});

test.describe('the journal', () => {
  test('filters by category, searches, and reads its hash', async ({ page }) => {
    await page.goto('/journal');
    const visible = page.locator('[data-list] [data-article]:visible');
    await expect(visible).toHaveCount(10);
    await page.getByRole('button', { name: 'Friendships', exact: true }).click();
    await expect(page.getByRole('button', { name: 'Friendships', exact: true })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await expect(visible).toHaveCount(2);
    await expect(page).toHaveURL(/#friendships$/);
    await page.getByRole('button', { name: 'All', exact: true }).click();
    await expect(visible).toHaveCount(10);
    const search = page.getByRole('searchbox', { name: 'Search the journal' });
    await search.fill('mixed');
    await expect(visible).toHaveCount(1);
    await search.fill('zzzz');
    await expect(visible).toHaveCount(0);
    await expect(page.locator('[data-empty]')).toBeVisible();
    await search.fill('');
    // Phones type straight apostrophes; the articles use curly ones.
    await search.fill("can't");
    expect(await visible.count()).toBeGreaterThan(0);
    await expect(page.locator('[data-count-status]')).toHaveText(/articles? shown\.$/);
    await search.fill('');
    // A hash that isn't a category (the skip link's) leaves the chosen one alone.
    await page.getByRole('button', { name: 'Friendships', exact: true }).click();
    await page.evaluate(() => {
      location.hash = 'main';
    });
    await page.waitForTimeout(200);
    await expect(visible).toHaveCount(2);
    await page.goto('/journal#communication');
    await expect(visible).toHaveCount(2);
    for (const category of [
      'Overthinking',
      'Friendships',
      'Dating & Relationships',
      'Communication',
      'Self-reflection',
    ]) {
      await expect(page.getByRole('button', { name: category, exact: true })).toBeVisible();
    }
  });

  test('articles: full drafts, structured data, related reading, a product link', async ({
    page,
  }, info) => {
    test.skip(
      info.project.name !== 'desktop-1440' && info.project.name !== 'mobile-390',
      'two sizes',
    );
    for (const slug of ARTICLES) {
      await page.goto(`/journal/${slug}`);
      const words = (await page.locator('.article__body').innerText())
        .split(/\s+/)
        .filter(Boolean).length;
      expect(words, slug).toBeGreaterThanOrEqual(780);
      expect(words, slug).toBeLessThanOrEqual(1250);
      const ld = (await page.locator('script[type="application/ld+json"]').allTextContents()).map(
        (text) => JSON.parse(text),
      );
      const article = ld.find((item) => item['@type'] === 'Article');
      expect(article.publisher.name).toBe('Nobody Gets Me');
      expect(article.datePublished).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      await expect(page.locator('.journal__list--related [data-article]')).toHaveCount(3);
      expect(
        await page
          .locator('.article__body a[href="/how-it-works"], .article__body a[href="/vision"]')
          .count(),
      ).toBeGreaterThan(0);
      await expect(page.locator('.article__body')).not.toContainText(
        /toxic|narcissis|gaslight|avoidant|overreact|diagnos(e|is) you|studies show|research shows/i,
      );
    }
  });
});

test.describe('touch and type', () => {
  test('controls are at least 44px tall, and body text is at least 16px', async ({
    page,
  }, info) => {
    test.skip(width(info) >= 1024, 'touch sizes');
    for (const route of [
      '/',
      '/journal',
      '/faq',
      '/pricing',
      '/contact',
      '/journal/mixed-signals',
    ]) {
      await page.goto(route);
      const small = await page.evaluate(() =>
        [
          ...document.querySelectorAll(
            '.btn, .filter, .perspective__tabs button, .tile, .reading, .faq__q, .nav__toggle, .footer__cols a, .placed__move, .motion-toggle, .text-link, .crumbs a, .help-lines a',
          ),
        ]
          .filter((element) => element.offsetParent !== null)
          .map((element) => ({
            text: element.textContent.trim().slice(0, 30),
            h: element.getBoundingClientRect().height,
          }))
          .filter((item) => item.h < 44),
      );
      expect(small, route).toEqual([]);
      const body = await page.evaluate(() => parseFloat(getComputedStyle(document.body).fontSize));
      expect(body).toBeGreaterThanOrEqual(16);
    }
  });
});

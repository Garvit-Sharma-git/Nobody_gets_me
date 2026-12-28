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
      page.locator('.zhero__ctas').getByRole('link', { name: 'See a call' }),
    ).toHaveAttribute('href', '#call');
    // The call has its own way in: sign-up, like every other.
    await expect(
      page.locator('.zcall__start').getByRole('link', { name: 'Try a call free' }),
    ).toHaveAttribute('data-path', '/auth/age');
    // No store badges, no email addresses, no purchase buttons.
    await expect(page.locator('a[href*="apps.apple.com"], a[href*="play.google.com"]')).toHaveCount(
      0,
    );
    await expect(page.locator('a[href^="mailto:"]')).toHaveCount(0);
  });

  test('the event interface records names only, never content', async ({ page }) => {
    const stopLinks = () =>
      page.evaluate(() => {
        document
          .querySelectorAll('a')
          .forEach((link) => link.addEventListener('click', (event) => event.preventDefault()));
      });
    const keysOnly = (events) =>
      events.every((event) =>
        Object.keys(event).every((key) =>
          ['name', 'path', 'at', 'target', 'demo', 'slug'].includes(key),
        ),
      );
    await page.goto('/');
    await stopLinks();
    await page.locator('.zhero__ctas a[data-app-link]').click();
    const home = await page.evaluate(() => window.nobodyGetsMeEvents);
    expect(home.map((event) => event.name)).toEqual([
      'page_view',
      'hero_cta_click',
      'signup_initiation',
    ]);
    expect(keysOnly(home)).toBe(true);
    // A demo starting is recorded by name, never by what was chosen.
    await page.goto('/how-it-works');
    await stopLinks();
    await page
      .locator('#how-facts')
      .getByRole('button', { name: '“They are ignoring me.”' })
      .click();
    const events = await page.evaluate(() => window.nobodyGetsMeEvents);
    expect(events.map((event) => event.name)).toEqual(['page_view', 'demo_start']);
    expect(keysOnly(events)).toBe(true);
    expect(JSON.stringify(events)).not.toContain('ignoring');
  });
});

test.describe('the homepage', () => {
  const ZONES = [
    'call',
    'familiar-1',
    'familiar-2',
    'familiar-3',
    'familiar-4',
    'familiar-5',
    'matters',
    'start',
  ];
  const zine = (page, key) => page.evaluate((k) => window.nobodyGetsMeZine[k], key);
  /** Scrolls so a zone's top sits at 40% of the screen, past the brain's line at 55%. */
  const reach = (page, name) =>
    page.evaluate((n) => {
      const zone = document.querySelector(`[data-brain-zone="${n}"]`);
      window.scrollTo(0, zone.getBoundingClientRect().top + window.scrollY - innerHeight * 0.4);
    }, name);
  const settled = async (page, name) => {
    await expect.poll(() => zine(page, 'spot'), { timeout: 20000 }).toBe(name);
    await expect.poll(() => zine(page, 'hopping'), { timeout: 20000 }).toBe(false);
  };

  test('the chapters in their order, with the copy as written', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('h1')).toHaveCount(1);
    const headings = await page.locator('main h1, main h2').allTextContents();
    expect(headings.map((text) => text.replace(/\s+/g, ' ').trim())).toEqual([
      'Get to know how you think.',
      'See it from another side.',
      'Some days it’s all in pieces.',
      'Talk it through, piece by piece.',
      'Some thoughts only untangle out loud.',
      'Some thoughts never get finished.',
      'A thought you haven’t finished is hard to say.',
      'Finish the thought.',
    ]);
    const sections = await page.$$eval('main > section', (elements) =>
      elements.map((element) => element.getAttribute('aria-labelledby')),
    );
    expect(sections).toEqual([
      'hero-title',
      'call-title',
      'familiar-title',
      'matters-title',
      'start-title',
    ]);
    await expect(page.locator('.zhero__sticker')).toHaveText('Clarity before you react.');
    await expect(page.locator('.zhero__ctas a')).toHaveText(['Start Free', 'See a call']);
    await expect(page.locator('.zhero__note')).toContainText('Not therapy');
    // Three reasons a call helps, and five ways a thought gets stuck.
    await expect(page.locator('.points h3')).toHaveText([
      'Faster than typing.',
      'No one taking sides.',
      'Hear your own patterns.',
    ]);
    await expect(page.locator('.scrap__tag')).toHaveText([
      'brain fog',
      'decisions',
      'focus',
      'unfinished',
      'words',
    ]);
    // It's about the thought, not a message: no texts, no replies, no one ignoring anyone.
    const words = (await page.locator('main').innerText()).toLowerCase();
    for (const phrase of ['replied', 'reply', 'ignore', 'text me', 'left on read']) {
      expect(words).not.toContain(phrase);
    }
    // No sound, no video, and no labels for anyone.
    await expect(page.locator('main audio, main video')).toHaveCount(0);
    for (const label of ['toxic', 'narcissist', 'avoidant']) {
      expect(words).not.toContain(label);
    }
  });

  test('the brain turns once over the hero, comes apart and back, and the lotus opens', async ({
    page,
  }) => {
    await page.goto('/');
    await expect.poll(() => zine(page, 'spot')).toBe('hero');
    expect(await zine(page, 'turn')).toBe(0);
    const front = page.locator('[data-lotus-front]');
    const bud = await front.evaluate((canvas) => canvas.toDataURL());
    const beat = (name) => page.locator(`[data-beat="${name}"]`);
    await expect(beat('open')).toHaveCSS('opacity', '1');
    await expect(beat('pieces')).toHaveCSS('opacity', '0');
    // The lotus is drawn crisp: whole screen pixels per art pixel.
    const pixels = await page.locator('[data-lotus-art]').evaluate((art) => {
      const size = art.getBoundingClientRect().width * window.devicePixelRatio;
      return size / 128;
    });
    expect(Math.abs(pixels - Math.round(pixels))).toBeLessThan(0.01);

    await page.evaluate(() => {
      const hero = document.querySelector('[data-zhero]');
      window.scrollTo(0, hero.offsetHeight - innerHeight);
    });
    await expect.poll(() => zine(page, 'progress'), { timeout: 20000 }).toBeCloseTo(1, 3);
    expect(await zine(page, 'turn')).toBe(360);
    expect(await zine(page, 'spot')).toBe('hero');
    expect(await front.evaluate((canvas) => canvas.toDataURL())).not.toBe(bud);
    await expect(beat('whole')).toHaveCSS('opacity', '1');
    await expect(beat('open')).toHaveCSS('opacity', '0');
    // Halfway back, halfway round.
    await page.evaluate(() => {
      const hero = document.querySelector('[data-zhero]');
      window.scrollTo(0, (hero.offsetHeight - innerHeight) / 2);
    });
    await expect.poll(() => zine(page, 'progress'), { timeout: 20000 }).toBeCloseTo(0.5, 3);
    const turn = await zine(page, 'turn');
    expect(turn).toBeGreaterThan(90);
    expect(turn).toBeLessThan(270);
    // A little further on it's in pieces, with those words alone on screen.
    await page.evaluate(() => {
      const hero = document.querySelector('[data-zhero]');
      window.scrollTo(0, (hero.offsetHeight - innerHeight) * 0.66);
    });
    await expect(beat('pieces')).toHaveCSS('opacity', '1');
    await expect(beat('turn')).toHaveCSS('opacity', '0');
    await expect(beat('whole')).toHaveCSS('opacity', '0');
  });

  test('the hero’s brain is made of pieces, or drawn where WebGL would be slow', async ({
    page,
  }) => {
    // These tests draw in software, which the page counts as slow.
    await page.goto('/');
    const hero = page.locator('[data-zhero]');
    const drawn = page.locator('[data-hero-brain] svg');
    await expect.poll(() => zine(page, 'spot')).toBe('hero');
    await expect(drawn).toBeVisible();
    await expect(hero).not.toHaveClass(/has-pieces/);

    // With a graphics card it's in pieces, and the drawn one steps aside.
    await page.addInitScript(() => {
      const real = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (kind, options) {
        return real.call(this, kind, { ...options, failIfMajorPerformanceCaveat: false });
      };
      const extension = WebGL2RenderingContext.prototype.getExtension;
      WebGL2RenderingContext.prototype.getExtension = function (name) {
        return name === 'WEBGL_debug_renderer_info' ? null : extension.call(this, name);
      };
    });
    await page.reload();
    await page.waitForFunction(() =>
      document.querySelector('[data-zhero]').classList.contains('has-pieces'),
    );
  });

  test('the brain jumps into the page, comic, and points at every card', async ({ page }) => {
    test.setTimeout(120000);
    await page.goto('/');
    const runner = page.locator('[data-brain-runner]');
    const heroBrain = page.locator('[data-hero-brain]');
    await expect(runner).toBeHidden();
    await expect(heroBrain).not.toHaveClass(/is-away/);
    await expect(heroBrain.locator('svg')).not.toHaveClass(/is-comic/);

    for (const name of ZONES) {
      await reach(page, name);
      await settled(page, name);
      await expect(runner).toBeVisible();
      await expect(heroBrain).toHaveClass(/is-away/);
      // Eyes, hands and legs, standing where the spot says, in the spot's pose.
      await expect(runner.locator('svg')).toHaveClass(/is-comic/);
      const where = await page.evaluate((n) => {
        const spot = document.querySelector(`[data-brain-spot="${n}"]`);
        const brain = document.querySelector('[data-brain-runner]');
        const a = spot.getBoundingClientRect();
        const b = brain.getBoundingClientRect();
        return {
          dx: a.left + a.width / 2 - (b.left + b.width / 2),
          dy: a.top + a.height / 2 - (b.top + b.height / 2),
          pose: getComputedStyle(spot).getPropertyValue('--brain-pose').trim(),
          shown: brain.querySelector('svg').dataset.pose,
          inside: b.left >= -1 && b.right <= innerWidth + 1,
        };
      }, name);
      expect(Math.abs(where.dx), name).toBeLessThanOrEqual(3);
      expect(Math.abs(where.dy), name).toBeLessThanOrEqual(3);
      expect(where.shown, name).toBe(where.pose);
      expect(where.inside, name).toBe(true);
    }
    // Back to the top, back into the lotus, plain again.
    await page.evaluate(() => window.scrollTo(0, 0));
    await settled(page, 'hero');
    await expect(runner).toBeHidden();
    await expect(heroBrain).not.toHaveClass(/is-away/);
  });

  test('the brain never covers a card’s words or a button', async ({ page }) => {
    await page.goto('/');
    for (const name of ZONES) {
      await reach(page, name);
      await settled(page, name);
      const overlaps = await page.evaluate(() => {
        // The brain's body: the middle of its box, without the empty room for its limbs.
        const b = document.querySelector('[data-brain-runner]').getBoundingClientRect();
        const body = {
          left: b.left + b.width * 0.24,
          right: b.right - b.width * 0.24,
          top: b.top + b.height * 0.25,
          bottom: b.bottom - b.height * 0.3,
        };
        return [...document.querySelectorAll('main h2, main h3, main p, main .btn')]
          .map((element) => element.getBoundingClientRect())
          .filter(
            (r) =>
              r.width &&
              r.left < body.right &&
              body.left < r.right &&
              r.top < body.bottom &&
              body.top < r.bottom,
          ).length;
      });
      expect(overlaps, name).toBe(0);
    }
  });

  test('the call loops like a GIF, only while it’s on screen', async ({ page }) => {
    await page.goto('/');
    const figure = page.getByRole('img', { name: /A call in the app, looping/ });
    await expect(figure).toHaveCount(1);
    const gif = page.locator('[data-call-gif]');
    const frame = () => gif.evaluate((canvas) => canvas.toDataURL());
    await gif.scrollIntoViewIfNeeded();
    const a = await frame();
    await expect.poll(frame, { timeout: 5000 }).not.toBe(a);
    // Off screen it rests.
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.waitForTimeout(400);
    const b = await frame();
    await page.waitForTimeout(600);
    expect(await frame()).toBe(b);
    await expect(page.locator('.zcall__start a')).toHaveText('Try a call free');
    await expect(page.locator('.zcall__start')).toContainText('The audio is never kept.');
  });

  test('a pause control holds the lotus, the brain and the call, and lets them go', async ({
    page,
  }) => {
    await page.goto('/');
    const toggle = page.locator('[data-motion-toggle]:visible');
    await expect(toggle).toHaveCount(1);
    await expect(toggle).toHaveAccessibleName('Pause motion');
    await expect(toggle).toHaveAttribute('aria-pressed', 'false');
    await expect(toggle.locator('[data-motion-tip]')).toHaveAttribute('aria-hidden', 'true');
    await toggle.focus();
    await expect(toggle.locator('[data-motion-tip]')).toBeVisible();
    await page.keyboard.press('Enter');
    await expect(toggle).toHaveAttribute('aria-pressed', 'true');
    await expect(toggle).toHaveAccessibleName('Pause motion');
    await expect(toggle.locator('[data-motion-tip]')).toHaveText('Resume motion');
    await expect(page.locator('html')).toHaveClass(/motion-paused/);
    // Scrolling on changes nothing it holds.
    await page.evaluate(() => {
      const hero = document.querySelector('[data-zhero]');
      window.scrollTo(0, hero.offsetHeight - innerHeight);
    });
    await page.waitForTimeout(600);
    expect(await zine(page, 'progress')).toBe(0);
    await expect(page.locator('.zhero__hint svg')).toHaveCSS('animation-play-state', 'paused');
    // The call holds its frame.
    await page.locator('[data-call-gif]').scrollIntoViewIfNeeded();
    const gif = page.locator('[data-call-gif]');
    const held = await gif.evaluate((canvas) => canvas.toDataURL());
    await page.waitForTimeout(600);
    expect(await gif.evaluate((canvas) => canvas.toDataURL())).toBe(held);
    expect(await zine(page, 'spot')).toBe('hero');
    // Let go: it carries on to where the page now is.
    await toggle.focus();
    await page.keyboard.press('Space');
    await expect(toggle).toHaveAttribute('aria-pressed', 'false');
    await expect(page.locator('html')).not.toHaveClass(/motion-paused/);
    await settled(page, 'call');
    await expect.poll(() => gif.evaluate((canvas) => canvas.toDataURL())).not.toBe(held);
    // Reduced motion turned on while the page is open holds everything, as the control does.
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await expect(page.locator('html')).toHaveClass(/motion-paused/);
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await expect(page.locator('html')).not.toHaveClass(/motion-paused/);
  });

  test('reduced motion: the lotus open, a still brain at every spot, nothing moving', async ({
    browser,
  }, info) => {
    const context = await browser.newContext({ ...info.project.use, reducedMotion: 'reduce' });
    const page = await context.newPage();
    await page.goto('/');
    await expect(page.locator('html')).toHaveClass(/zine-still/);
    // No runway: the hero is one screen, and the brain stands above the open lotus.
    const tall = await page
      .locator('[data-zhero]')
      .evaluate((hero) => hero.offsetHeight / window.innerHeight);
    expect(tall).toBeLessThan(1.5);
    await expect(page.locator('[data-brain-runner]')).toBeHidden();
    await expect(page.locator('[data-hero-brain]')).toBeVisible();
    await expect(page.locator('.brain-spot__still')).toHaveCount(ZONES.length);
    for (const still of await page.locator('.brain-spot__still').all()) {
      await still.scrollIntoViewIfNeeded();
      await expect(still).toBeVisible();
    }
    await expect(page.locator('[data-motion-toggle]:visible')).toHaveCount(0);
    const gif = page.locator('[data-call-gif]');
    await gif.scrollIntoViewIfNeeded();
    const a = await gif.evaluate((canvas) => canvas.toDataURL());
    await page.waitForTimeout(800);
    expect(await gif.evaluate((canvas) => canvas.toDataURL())).toBe(a);
    await context.close();
  });
});

test.describe('the Thought Field', () => {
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

  test('reduced motion: a closing field is calm, not frozen mid-clutter', async ({
    browser,
  }, info) => {
    const context = await browser.newContext({ ...info.project.use, reducedMotion: 'reduce' });
    const page = await context.newPage();
    await page.goto('/about');
    await expect
      .poll(() => page.locator('.field--calm').evaluate((layer) => Number(layer.dataset.state)))
      .toBe(1);
    await context.close();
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
  test('How It Works: the perspective selector’s cards never overlap', async ({ page }) => {
    await page.goto('/how-it-works');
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

  test('How It Works: six stages, the fact demo and the Clarity Card', async ({ page }) => {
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
    await expect(plans).toContainText('3 Clarity Sessions per month.');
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
    await expect(page.locator('.faq__q')).toHaveCount(19);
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

  test('Privacy, Terms and Contact say plainly what isn’t ready', async ({ page }) => {
    await page.goto('/privacy');
    await expect(page.locator('h1')).toHaveText('Your thoughts deserve to be handled with care.');
    await expect(page.locator('.notice')).toContainText('being written and reviewed');
    await expect(page.locator('main')).not.toContainText(
      /encrypted|never sold|100% secure|completely private|fully secure/i,
    );
    await page.goto('/terms');
    await expect(page.locator('.notice')).toContainText('require legal review');
    await page.goto('/contact');
    await expect(page.locator('h1')).toHaveText('Let’s talk.');
    await expect(page.locator('.notice')).toContainText('aren’t available yet');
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

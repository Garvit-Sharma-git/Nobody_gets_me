/*
 * Evidence of the homepage's eight motion experiences, each captured in Chrome at several
 * moments as it plays:
 *
 *   1 the hero's thoughts forming            5 sorting a thought into what you know
 *   2 the thoughts' ambient movement         6 the session, in the phone
 *   3 the readings separating on a change    7 the Clarity Card assembling from fragments
 *   4 one reading looked at on its own       8 the resolution, around the last call to action
 *
 * The scroll-driven ones (6, 7, 8) are captured at points in the homepage's story (story.js),
 * so the card's frames are its 65–85% band, step by step.
 *
 *   node website/scripts/sequences.mjs <label> [--size=1440]   (or 390 for a phone)
 *
 * Writes website/review/<label>/seq-<size>-*.png and motion.json (how far the thoughts moved
 * between frames), ignored by git and by Firebase Hosting.
 */
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';

import { serve } from './serve.mjs';

const site = fileURLToPath(new URL('..', import.meta.url));
const label = process.argv[2] ?? 'sequences';
const size = process.argv.find((arg) => arg.startsWith('--size='))?.split('=')[1] ?? '1440';
const VIEWPORTS = {
  1440: { width: 1440, height: 900 },
  1280: { width: 1280, height: 800 },
  768: { width: 768, height: 1024 },
  390: { width: 390, height: 844, isMobile: true, hasTouch: true, deviceScaleFactor: 2 },
  360: { width: 360, height: 800, isMobile: true, hasTouch: true, deviceScaleFactor: 2 },
};
const out = path.join(site, 'review', label);

async function main() {
  await mkdir(out, { recursive: true });
  const server = await serve({ port: 0 });
  const browser = await chromium.launch({
    channel: 'chrome',
    args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--ignore-gpu-blocklist'],
  });
  const { width, height, ...device } = VIEWPORTS[size];
  const context = await browser.newContext({ viewport: { width, height }, ...device });
  const page = await context.newPage();
  const shot = (name) => page.screenshot({ path: path.join(out, `seq-${size}-${name}.png`) });
  const wait = (ms) => page.waitForTimeout(ms);
  const motion = {};

  /** Where every thought is on screen, to show they really move. */
  const positions = () =>
    page.$$eval('[data-field="page"] [data-thought]', (elements) =>
      elements.map((element) => {
        const box = element.getBoundingClientRect();
        return [Math.round(box.x), Math.round(box.y), Number(getComputedStyle(element).opacity)];
      }),
    );
  const moved = (a, b) =>
    Math.round(
      a.reduce((sum, [x, y], i) => sum + Math.hypot(x - b[i][0], y - b[i][1]), 0) / a.length,
    );

  /** Scrolls to where the story reaches `share`, and waits for the scene to settle there. */
  const story = async (share, settle = 900) => {
    await page.evaluate((p) => window.scrollTo(0, window.nobodyGetsMeStory.scrollFor(p)), share);
    await page.waitForFunction(() => {
      const value = window.nobodyGetsMeStory;
      return value.progress === value.target;
    });
    await wait(settle);
  };

  /** Brings an element to the middle of the screen, as a reader scrolling to it would. */
  const centre = async (selector, settle = 1600) => {
    await page.evaluate((s) => {
      const element = document.querySelector(s);
      const box = element.getBoundingClientRect();
      window.scrollTo(0, window.scrollY + box.top + box.height / 2 - window.innerHeight / 2);
    }, selector);
    await wait(settle);
  };

  try {
    // 1. The hero: a quiet moment, then the thoughts arrive and crowd around it.
    await page.goto(server.url + '/', { waitUntil: 'domcontentloaded' });
    const start = Date.now();
    const at = async (seconds, name) => {
      await wait(Math.max(0, seconds * 1000 - (Date.now() - start)));
      await shot(name);
    };
    await at(0.7, '1-hero-a-quiet');
    await at(2.6, '1-hero-b-arriving');
    await at(5.4, '1-hero-c-clutter');
    await at(9.8, '1-hero-d-headline');

    // 2. Ambient: the field never stands still.
    const before = await positions();
    await wait(2500);
    const after = await positions();
    await shot('2-ambient');
    motion.ambientPxIn2500ms = moved(before, after);

    // 3. A different situation: the readings fold into the message, the next ones branch out.
    await centre('.perspective__stage');
    await shot('3-perspective-a-before');
    await page.click('[role="tab"][data-scenario="cancelled"]');
    await wait(260);
    await shot('3-perspective-b-folding');
    await wait(520);
    await shot('3-perspective-c-branching');
    await wait(1300);
    await shot('3-perspective-d-settled');

    // 4. One reading on its own: it comes forward; the others, and their thoughts, step back.
    const readings = await positions();
    await page.click('[data-panel="cancelled"] .reading >> nth=1');
    await wait(160);
    await shot('4-reading-a-chosen');
    await wait(1400);
    await shot('4-reading-b-focused');
    motion.focusPx = moved(readings, await positions());
    await page.keyboard.press('Escape');

    // 5. Sorting: a thought becomes the focus, then settles into what you know.
    await centre('[data-fact-demo]');
    await page.click('[data-fact-demo] [data-statement="read"]', { force: true });
    await wait(400);
    await shot('5-sort-a-chosen');
    await page.click('[data-fact-demo] [data-place="know"]');
    await wait(300);
    await shot('5-sort-b-flying');
    await wait(900);
    await page.click('[data-fact-demo] [data-statement="ignoring"]', { force: true });
    await page.click('[data-fact-demo] [data-place="assume"]');
    await wait(1400);
    await shot('5-sort-c-settled');

    // 6. The session, in the phone: each screen as its step is reached, the phone held while
    // the steps pass. Captured just after the story reaches each step.
    const sessionMarks = await page.evaluate(() =>
      Object.entries(window.nobodyGetsMeStory.marks)
        .filter(([name]) => name.startsWith('session-'))
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([, mark]) => mark.at),
    );
    for (const [index, name] of [
      [0, 'a-home'],
      [1, 'b-first-message'],
      [2, 'c-one-question'],
      [3, 'd-known-and-guessed'],
      [4, 'e-card'],
      [5, 'f-call'],
    ]) {
      await story(sessionMarks[index] + 0.012, 1300);
      await shot(`6-session-${name}`);
    }

    // 7. The card, held on screen through its band: the thoughts gather beside it and the
    // message comes back into it, its outline forms, and each row comes in, in order.
    const rows = () =>
      page.$$eval('[data-card-row]', (elements) =>
        elements.map((element) => Number(getComputedStyle(element).opacity).toFixed(2)),
      );
    motion.card = {};
    // Inside the hold, once the card is done: read from the story, since it differs by screen.
    const held = await page.evaluate(() => window.nobodyGetsMeStory.held.to);
    for (const [share, name] of [
      [0.666, 'a-gathering'],
      [0.697, 'b-outline'],
      [0.735, 'c-situation-feeling'],
      [0.764, 'd-known-assumed'],
      [0.792, 'e-perspective-matters'],
      [0.815, 'f-next-step'],
      [0.85, 'g-resolved'],
      [held - 0.004, 'h-held'],
    ]) {
      await story(share, 700);
      await shot(`7-card-${name}`);
      motion.card[share] = (await rows()).join(' ');
    }

    // 8. The resolution: a few calm thoughts, ordered, around the last call to action.
    await story(1, 2400);
    await shot('8-resolve');
    await centre('.chapter--close .chapter__actions', 1600);
    await shot('8-resolve-cta');

    await writeFile(path.join(out, `motion-${size}.json`), JSON.stringify(motion, null, 2));
    console.log(`Sequences in ${out}`, motion);
  } finally {
    await browser.close();
    await server.close();
  }
}

await main();

/*
 * The homepage as one continuous experience: screenshots at set points of its story (the
 * progress of story.js, 0 at the top and 1 at the final call to action), and a video of the
 * whole visit, in Chrome.
 *
 *   node website/scripts/scroll-review.mjs <label> [--sizes=1440,390] [--video] [--strip] [--chapters]
 *
 * Writes website/review/<label>/scroll-<size>-<percent>.png; with --strip, the whole page one
 * screen at a time (strip-<size>-<n>.png, which stack into a full-page view, since a full-page
 * screenshot can't show the fixed Thought Field); and with --video, visit-<size>.webm,
 * compressed to 25 MB at most (compress-video.mjs); with --chapters, each chapter in the order
 * it's written, its top just under the navigation (chapter-<size>-<n>.png, and chapters.json
 * with where each one sits in the story).
 * Ignored by git and by Firebase Hosting.
 */
import { spawnSync } from 'node:child_process';
import { mkdir, readdir, rename, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';

import { serve } from './serve.mjs';

const site = fileURLToPath(new URL('..', import.meta.url));
const label = process.argv[2] ?? 'scroll';
const option = (name, fallback) =>
  process.argv.find((arg) => arg.startsWith(`--${name}=`))?.split('=')[1] ?? fallback;
const sizes = option('sizes', '1440,390').split(',');
const video = process.argv.includes('--video');
const strip = process.argv.includes('--strip');
const chapters = process.argv.includes('--chapters');
const SIZES = {
  1440: { width: 1440, height: 900 },
  1280: { width: 1280, height: 800 },
  768: { width: 768, height: 1024 },
  390: { width: 390, height: 844 },
  360: { width: 360, height: 800 },
};
const SHARES = [0, 0.12, 0.2, 0.3, 0.4, 0.52, 0.64, 0.75, 0.85, 0.89, 1];
const out = path.join(site, 'review', label);

// Where the story reaches a share of its progress (the page's scroll, if it has no story).
const scrollTo = (page, share) =>
  page.evaluate((p) => {
    const story = window.nobodyGetsMeStory;
    const max = document.documentElement.scrollHeight - window.innerHeight;
    window.scrollTo(0, Math.round(story ? story.scrollFor(p) : max * p));
  }, share);

async function main() {
  await mkdir(out, { recursive: true });
  const server = await serve({ port: 0 });
  const browser = await chromium.launch({
    channel: 'chrome',
    args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--ignore-gpu-blocklist'],
  });
  try {
    for (const size of sizes) {
      const viewport = SIZES[size];
      const tmp = path.join(out, `video-tmp-${size}`);
      const context = await browser.newContext({
        viewport,
        deviceScaleFactor: 1,
        ...(video ? { recordVideo: { dir: tmp, size: viewport } } : {}),
      });
      const page = await context.newPage();
      await page.goto(server.url + '/', { waitUntil: 'domcontentloaded' });
      // Let the opening sequence play out first, as a visitor would see it.
      await page.waitForTimeout(10500);
      for (const share of SHARES) {
        await scrollTo(page, share);
        await page.waitForTimeout(2600);
        await page.screenshot({
          path: path.join(
            out,
            `scroll-${size}-${String(Math.round(share * 100)).padStart(3, '0')}.png`,
          ),
        });
      }
      if (chapters) {
        const list = await page.$$eval('main > section', (elements) =>
          elements.map((element) => element.getAttribute('aria-labelledby')),
        );
        const where = [];
        for (const [index, id] of list.entries()) {
          const at = await page.evaluate((name) => {
            const section = document.querySelector(`main > section[aria-labelledby="${name}"]`);
            const nav = document.querySelector('[data-nav]').getBoundingClientRect().bottom;
            const y = section.getBoundingClientRect().top + window.scrollY - nav;
            window.scrollTo(0, y);
            const story = window.nobodyGetsMeStory;
            return story ? Number(story.progressAt(window.scrollY).toFixed(3)) : null;
          }, id);
          await page.waitForTimeout(1600);
          await page.screenshot({
            path: path.join(out, `chapter-${size}-${String(index + 1).padStart(2, '0')}.png`),
          });
          where.push({ chapter: index + 1, id, progressAtTop: at });
        }
        await writeFile(path.join(out, `chapters-${size}.json`), JSON.stringify(where, null, 2));
      }
      if (strip) {
        const { total, step } = await page.evaluate(() => ({
          total: document.documentElement.scrollHeight,
          step: window.innerHeight,
        }));
        for (let i = 0, y = 0; y < total; i++, y += step) {
          await page.evaluate((top) => window.scrollTo(0, top), y);
          await page.waitForTimeout(1400);
          await page.screenshot({
            path: path.join(out, `strip-${size}-${String(i).padStart(2, '0')}.png`),
          });
        }
      }
      if (video) {
        // A steady scroll from top to bottom, for the recording.
        await scrollTo(page, 0);
        await page.waitForTimeout(1500);
        await page.evaluate(async () => {
          const max = document.documentElement.scrollHeight - window.innerHeight;
          for (let y = 0; y <= max; y += 12) {
            window.scrollTo(0, y);
            await new Promise((resolve) => requestAnimationFrame(resolve));
          }
        });
        await page.waitForTimeout(1500);
      }
      await context.close();
      if (video) {
        const files = await readdir(tmp);
        if (files[0]) {
          await rename(path.join(tmp, files[0]), path.join(out, `visit-${size}.webm`));
          // Kept small (25 MB at most) with readable motion.
          spawnSync(
            process.execPath,
            [
              path.join(site, 'scripts', 'compress-video.mjs'),
              path.join(out, `visit-${size}.webm`),
            ],
            { stdio: 'inherit' },
          );
        }
        await rm(tmp, { recursive: true, force: true });
      }
      console.log(`  ${size}: done`);
    }
  } finally {
    await browser.close();
    await server.close();
  }
}

await main();

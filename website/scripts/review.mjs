/*
 * Visual review: screenshots of the built site in Chrome, for judging the design by eye.
 *
 *   node website/scripts/review.mjs <label> [--sizes=1440,390] [--pages=home,vision]
 *
 * Writes website/review/<label>/ (ignored by git and by Firebase Hosting) and an index.html
 * there that shows every capture. Nothing here is a test; it's for looking at the result.
 */
import { mkdir, readdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';

import { serve } from './serve.mjs';

const site = fileURLToPath(new URL('..', import.meta.url));
const label = process.argv[2] ?? 'latest';
const option = (name, fallback) =>
  process.argv.find((arg) => arg.startsWith(`--${name}=`))?.split('=')[1] ?? fallback;

const SIZES = {
  1440: { width: 1440, height: 900 },
  1280: { width: 1280, height: 800 },
  768: { width: 768, height: 1024 },
  390: { width: 390, height: 844 },
  360: { width: 360, height: 800 },
};
const PAGES = {
  home: '/',
  vision: '/vision',
  'how-it-works': '/how-it-works',
  journal: '/journal',
  pricing: '/pricing',
  about: '/about',
  faq: '/faq',
  privacy: '/privacy',
  terms: '/terms',
  contact: '/contact',
  article: '/journal/mixed-signals',
};

const sizes = option('sizes', '1440,390').split(',');
const pages = option('pages', 'home,vision,how-it-works,journal,pricing').split(',');
const sections = process.argv.includes('--sections');
const out = path.join(site, 'review', label);

async function scrollThrough(page) {
  await page.evaluate(async () => {
    const step = Math.round(window.innerHeight * 0.5);
    for (let y = 0; y < document.documentElement.scrollHeight; y += step) {
      window.scrollTo(0, y);
      await new Promise((resolve) => setTimeout(resolve, 120));
    }
  });
}

async function main() {
  await mkdir(out, { recursive: true });
  const server = await serve({ port: 0 });
  const browser = await chromium.launch({
    channel: 'chrome',
    args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--ignore-gpu-blocklist'],
  });
  const problems = [];
  try {
    for (const size of sizes) {
      const context = await browser.newContext({ viewport: SIZES[size], deviceScaleFactor: 1 });
      const page = await context.newPage();
      page.on('pageerror', (error) => problems.push(`${size} ${error.message}`));
      for (const name of pages) {
        await page.goto(server.url + PAGES[name], { waitUntil: 'networkidle' });
        await page.waitForTimeout(5500);
        await page.screenshot({ path: path.join(out, `${name}-${size}-top.png`) });
        await scrollThrough(page);
        await page.evaluate(() => window.scrollTo(0, 0));
        await page.waitForTimeout(800);
        const height = await page.evaluate(() => document.documentElement.scrollHeight);
        const part = 2400;
        for (let i = 0; i * part < height; i++) {
          await page.evaluate((y) => window.scrollTo(0, y), i * part);
          await page.waitForTimeout(900);
          await page.screenshot({
            path: path.join(out, `${name}-${size}-full-${i}.png`),
            fullPage: true,
            clip: {
              x: 0,
              y: i * part,
              width: SIZES[size].width,
              height: Math.min(part, height - i * part),
            },
          });
        }
        if (sections && name === 'home') {
          const count = await page.locator('main > section').count();
          for (let i = 0; i < count; i++) {
            const section = page.locator('main > section').nth(i);
            await section.scrollIntoViewIfNeeded();
            await page.waitForTimeout(1600);
            await page.screenshot({ path: path.join(out, `home-${size}-section-${i + 1}.png`) });
          }
        }
      }
      await context.close();
    }
  } finally {
    await browser.close();
    await server.close();
  }
  const files = (await readdir(out)).filter((file) => file.endsWith('.png')).sort();
  await writeFile(
    path.join(out, 'index.html'),
    `<!doctype html><meta charset="utf-8"><title>Review: ${label}</title><body style="margin:0;background:#11151D;color:#C7DCEC;font:14px sans-serif">${files
      .map(
        (file) =>
          `<figure style="margin:24px"><figcaption style="margin-bottom:8px">${file}</figcaption><img src="${file}" style="max-width:100%;border:1px solid #343E4B"></figure>`,
      )
      .join('')}</body>`,
  );
  console.log(`${files.length} captures in ${out}`);
  if (problems.length) {
    console.log(`Page errors:\n${problems.join('\n')}`);
  }
}

await main();

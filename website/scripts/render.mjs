/*
 * Renders the website's images in Chrome, from the same styles and thoughts the live site uses:
 *   - a journal cover for each category (1280 × 800 and 640 × 400 JPEG): a few of the
 *     category's thoughts around one point, the Thought Field at rest
 *   - an Open Graph image for every page (1200 × 630 JPEG), with the moment and its thoughts
 *   - the icons: favicon.png, and assets/brand/icon-180.png and icon-512.png
 *
 *   npm run website:render
 *
 * It builds the site first, so the images always come from the current stylesheet.
 */
import { mkdir, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';

import { COVER_WIDTHS, COVERS, momentChip } from '../src/components.mjs';
import { FACTS } from '../src/facts.mjs';
import { appIcon, mark, ogKey } from '../src/layout.mjs';
import { escape } from '../src/markdown.mjs';
import { THOUGHTS } from '../src/scripts/thoughts.mjs';
import { allPages, build } from './build.mjs';
import { serve } from './serve.mjs';

const site = fileURLToPath(new URL('..', import.meta.url));

/** A small, repeatable scatter of points: the same picture every time it's rendered. */
function points(count, seed) {
  let value = seed;
  const next = () => {
    value = (value * 9301 + 49297) % 233280;
    return value / 233280;
  };
  return Array.from({ length: count }, () => ({ x: next(), y: next(), r: next() }));
}

const thoughtClass = (index) => {
  const thought = THOUGHTS[index];
  return `thought thought--t${thought.tier} thought--${thought.tone}`;
};

/**
 * The particles and lines behind a composition, as SVG in a 100 × 100 box: teal pencil marks on
 * paper, the nearest deepest and never above 0.35, the furthest a faint tint.
 */
const DOT_NEAR = '#2f6b6f';
const DOT_MID = '#4c9296';
const DOT_FAR = '#c3dcdb';

function backdrop({ seed, links, centre }) {
  const dots = points(70, seed)
    .map(
      (point) =>
        `<circle cx="${(point.x * 100).toFixed(2)}" cy="${(point.y * 100).toFixed(2)}" r="${(0.12 + point.r * 0.28).toFixed(2)}" fill="${point.r > 0.82 ? DOT_NEAR : point.r > 0.5 ? DOT_MID : DOT_FAR}" opacity="${(point.r > 0.82 ? 0.35 : 0.18 + point.r * 0.5).toFixed(2)}"/>`,
    )
    .join('');
  const lines = links
    .map(
      ([x, y]) =>
        `<line x1="${centre[0]}" y1="${centre[1]}" x2="${x.toFixed(2)}" y2="${y.toFixed(2)}" stroke="${DOT_MID}" stroke-width="0.12" opacity="0.32"/>`,
    )
    .join('');
  return `<svg class="backdrop" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">${lines}${dots}</svg>`;
}

/* ------------------------------------------------------------------------------------------ */

/** Where a cover's five thoughts sit: [left %, top %, size in vw, opacity, tilt]. */
const COVER_SLOTS = [
  [50, 50, 3.3, 1, -2],
  [27, 24, 2.1, 0.9, 3],
  [74, 28, 1.9, 0.82, -3],
  [29, 77, 1.7, 0.62, 2],
  [72, 75, 1.5, 0.52, -2],
];

function coverPage(category) {
  const indices = COVERS[category];
  const seed = [...category].reduce((sum, char) => sum + char.charCodeAt(0), 0);
  const thoughts = indices
    .map((index, slot) => {
      const [left, top, size, opacity, tilt] = COVER_SLOTS[slot];
      return `<span class="${thoughtClass(index)}" style="left:${left}%;top:${top}%;font-size:${size}vw;opacity:${opacity};transform:translate(-50%,-50%) rotate(${tilt}deg)">${escape(THOUGHTS[index].text)}</span>`;
    })
    .join('');
  return `<!doctype html>
<html><head><meta charset="utf-8" />
<link rel="stylesheet" href="/assets/css/site.css" />
<style>
  html, body { margin: 0; width: 100vw; height: 100vh; overflow: hidden; background: var(--paper); }
  .cover-art { position: relative; width: 100vw; height: 100vh; overflow: hidden;
    background: radial-gradient(circle at 50% 50%, rgba(205, 235, 228, 0.45) 0, rgba(205, 235, 228, 0) 70%); }
  .backdrop { position: absolute; inset: 0; width: 100%; height: 100%; }
  .cover-art .thought { position: absolute; will-change: auto; white-space: nowrap; }
  /* Prominent thoughts are a white pill on the paper; the tones (teal, ink) come from site.css. */
  .cover-art .thought--t1 { background: var(--surface); color: var(--ink);
    box-shadow: 0 6px 18px rgba(43, 33, 24, 0.08), inset 0 0 0 1px #e2dcd3; }
  .cover-art .thought--blue { background: var(--teal); color: var(--on-teal); box-shadow: 0 18px 40px -20px var(--teal-glow); }
</style></head>
<body><div class="cover-art">${backdrop({ seed, centre: [50, 50], links: COVER_SLOTS.slice(1).map(([x, y]) => [x, y]) })}${thoughts}</div></body></html>`;
}

/* ------------------------------------------------------------------------------------------ */

/** The thoughts around the moment in an Open Graph image: [index, left px, top px, tilt]. */
const OG_THOUGHTS = [
  [0, 700, 120, -4],
  [1, 1040, 150, 3],
  [3, 1050, 480, -3],
  [11, 700, 490, 5],
  [4, 680, 300, -2],
  [6, 1040, 300, 2],
  [9, 900, 575, -2],
  [12, 880, 58, 2],
];

function ogPage({ eyebrow, title, sub, size }) {
  const thoughts = OG_THOUGHTS.map(
    ([index, left, top, tilt]) =>
      `<span class="${thoughtClass(index)}" style="left:${left}px;top:${top}px;transform:translate(-50%,-50%) rotate(${tilt}deg)">${escape(THOUGHTS[index].text)}</span>`,
  ).join('');
  return `<!doctype html>
<html><head><meta charset="utf-8" />
<link rel="stylesheet" href="/assets/css/site.css" />
<style>
  html, body { margin: 0; width: 1200px; height: 630px; overflow: hidden; background: var(--paper); }
  .og { position: relative; width: 1200px; height: 630px; color: var(--ink);
    background: radial-gradient(circle at 870px 315px, rgba(248, 217, 196, 0.45) 0, rgba(248, 217, 196, 0) 56%); }
  .og__art { position: absolute; inset: 0; }
  .backdrop { position: absolute; left: 560px; top: 0; width: 640px; height: 630px; }
  .og .thought { position: absolute; opacity: 1; will-change: auto; }
  /* Prominent thoughts are a white pill on the paper; the tones (teal, ink) come from site.css. */
  .og .thought--t1 { font-size: 22px; background: var(--surface); color: var(--ink);
    box-shadow: 0 6px 18px rgba(43, 33, 24, 0.08), inset 0 0 0 1px #e2dcd3; }
  .og .thought--t2 { font-size: 17px; }
  .og .thought--t3 { font-size: 15px; }
  .og .thought--blue { background: var(--teal); color: var(--on-teal); box-shadow: 0 18px 40px -20px var(--teal-glow); }
  .og__moment { position: absolute; left: 870px; top: 315px; transform: translate(-50%, -50%); }
  .og__copy { position: absolute; left: 72px; top: 72px; bottom: 72px; width: 520px; display: flex; flex-direction: column; }
  .og__brand { display: flex; align-items: center; gap: 12px; }
  .og__brand .mark { width: 40px; height: 40px; color: var(--teal); }
  .og__brand span { font-family: var(--font-display); font-weight: 600; font-size: 26px; letter-spacing: -0.025em; color: var(--ink); }
  .og__eyebrow { margin-top: auto; font-size: 16px; letter-spacing: 0.12em; text-transform: uppercase; font-weight: 600; color: var(--teal); }
  .og__title { margin-top: 14px; font-family: var(--font-display); font-weight: 600; font-size: ${size}px; line-height: 1.02; letter-spacing: -0.035em; text-wrap: balance; color: var(--ink); }
  .og__sub { margin-top: 18px; font-family: var(--font-display); font-size: 26px; color: var(--teal); }
</style></head>
<body><div class="og">
  <div class="og__art">${backdrop({
    seed: 7,
    centre: [50, 50],
    links: OG_THOUGHTS.map(([, left, top]) => [((left - 560) / 640) * 100, (top / 630) * 100]),
  })}${thoughts}<div class="og__moment">${momentChip()}</div></div>
  <div class="og__copy">
    <div class="og__brand">${mark()}<span>${FACTS.name}</span></div>
    ${eyebrow ? `<p class="og__eyebrow">${escape(eyebrow)}</p>` : '<p class="og__eyebrow"></p>'}
    <p class="og__title">${escape(title)}</p>
    ${sub ? `<p class="og__sub">${escape(sub)}</p>` : ''}
  </div>
</div></body></html>`;
}

function iconPage(size, { rounded }) {
  const svg = appIcon({ size, rounded });
  return `<!doctype html><html><head><style>html,body{margin:0;background:transparent}svg{display:block}</style></head><body>${svg}</body></html>`;
}

async function save(relative, buffer) {
  const file = path.join(site, relative);
  await mkdir(path.dirname(file), { recursive: true });
  await writeFile(file, buffer);
}

async function main() {
  await build({ quiet: true });
  const { pages } = await allPages();

  const extras = new Map();
  const server = await serve({
    port: 0,
    extra: (pathname) => (extras.has(pathname) ? { body: extras.get(pathname) } : null),
  });
  const browser = await chromium.launch({ channel: 'chrome' });

  try {
    // The previous design's stills are no longer used anywhere.
    await rm(path.join(site, 'assets', 'shift'), { recursive: true, force: true });

    // Journal covers.
    const covers = await browser.newContext({ deviceScaleFactor: 1 });
    const coverTab = await covers.newPage();
    for (const category of Object.keys(COVERS)) {
      extras.set('/__cover', coverPage(category));
      for (const width of COVER_WIDTHS) {
        await coverTab.setViewportSize({ width, height: Math.round(width * 0.625) });
        await coverTab.goto(`${server.url}/__cover`);
        await coverTab.evaluate(() => document.fonts.ready);
        await save(
          `assets/covers/${category}-${width}.jpg`,
          await coverTab.screenshot({ type: 'jpeg', quality: 84 }),
        );
        console.log(`  assets/covers/${category}-${width}.jpg`);
      }
    }
    await covers.close();

    // Open Graph images.
    const og = await browser.newContext({ viewport: { width: 1200, height: 630 } });
    const ogTab = await og.newPage();
    for (const definition of pages) {
      const key = ogKey(definition.path);
      const title =
        definition.path === '/'
          ? 'One text. A hundred theories.'
          : (definition.ogTitle ?? definition.title);
      extras.set(
        '/__og',
        ogPage({
          eyebrow:
            definition.path === '/'
              ? ''
              : definition.path.startsWith('/journal/')
                ? `Journal · ${definition.jsonLd?.[0]?.articleSection ?? ''}`
                : definition.title,
          title,
          sub: definition.path === '/' ? FACTS.tagline : '',
          size: key === 'home' ? 68 : title.length > 46 ? 44 : 58,
        }),
      );
      await ogTab.goto(`${server.url}/__og`);
      await ogTab.evaluate(() => document.fonts.ready);
      await save(`assets/og/${key}.jpg`, await ogTab.screenshot({ type: 'jpeg', quality: 86 }));
      console.log(`  assets/og/${key}.jpg`);
    }
    await og.close();

    // Icons.
    const icons = await browser.newContext({ deviceScaleFactor: 1 });
    const iconTab = await icons.newPage();
    for (const [file, size, rounded] of [
      ['favicon.png', 32, true],
      ['assets/brand/icon-180.png', 180, false],
      ['assets/brand/icon-512.png', 512, false],
    ]) {
      await iconTab.setViewportSize({ width: size, height: size });
      extras.set('/__icon', iconPage(size, { rounded }));
      await iconTab.goto(`${server.url}/__icon`);
      await save(file, await iconTab.screenshot({ omitBackground: true }));
      console.log(`  ${file}`);
    }
    await icons.close();
  } finally {
    await browser.close();
    await server.close();
  }

  // Rebuild so every page can confirm its images exist.
  const { missing } = await build({ quiet: true });
  if (missing.length) {
    throw new Error(`Still missing after rendering:\n${missing.join('\n')}`);
  }
  console.log('Rendered every image.');
}

await main();

/*
 * One page comparing two rounds of captures side by side: the homepage at each share of the
 * scroll, the whole homepage, the heroes at every size, the supporting pages, the motion
 * sequences and the recorded visits.
 *
 *   node website/scripts/compare.mjs <before> <after>
 *
 * Writes website/review/index.html (ignored by git and by Firebase Hosting).
 */
import { readdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const site = fileURLToPath(new URL('..', import.meta.url));
const review = path.join(site, 'review');
const [before = 'round2-before', after = 'round2-after'] = process.argv.slice(2);

const list = async (folder) => {
  try {
    return (await readdir(path.join(review, folder))).sort();
  } catch {
    return [];
  }
};

const img = (folder, file) =>
  file ? `<img src="${folder}/${file}" alt="${file}" loading="lazy" />` : '<p class="none">—</p>';
const pair = (title, a, b) => `<section><h3>${title}</h3><div class="pair">
  <figure><figcaption>Before</figcaption>${a}</figure>
  <figure><figcaption>After</figcaption>${b}</figure>
</div></section>`;
const stack = (folder, files) =>
  files.length
    ? `<div class="stack">${files.map((file) => img(folder, file)).join('')}</div>`
    : '<p class="none">—</p>';

async function main() {
  const a = await list(before);
  const b = await list(after);
  const has = (files, name) => (files.includes(name) ? name : null);
  const parts = [];

  // Earlier rounds captured shares of the page's scroll; from round 3, shares of the story.
  parts.push(
    '<h2>The homepage through its story</h2><p class="none">Before: a share of the page’s scroll. After: the same share of the story’s progress (0 at the top, 1 at the final call to action).</p>',
  );
  for (const size of ['1440', '1280', '768', '390', '360']) {
    for (const share of ['000', '015', '030', '045', '065', '075', '085', '089', '100']) {
      const name = `scroll-${size}-${share}.png`;
      if (has(a, name) || has(b, name)) {
        parts.push(
          pair(
            `${size} wide, ${Number(share)}%`,
            img(before, has(a, name)),
            img(after, has(b, name)),
          ),
        );
      }
    }
  }

  // The chapters in the order they're written (round 3 on).
  if (b.some((file) => file.startsWith('chapter-'))) {
    parts.push('<h2>The chapters, in order</h2>');
    for (const size of ['1440', '1280', '768', '390', '360']) {
      const shots = b.filter((file) => file.startsWith(`chapter-${size}-`));
      if (shots.length) {
        parts.push(`<section><h3>${size} wide</h3>${stack(after, shots)}</section>`);
      }
    }
  }

  parts.push('<h2>The whole homepage</h2>');
  for (const size of ['1440', '1280', '768', '390', '360']) {
    const old = a.filter((file) => file.startsWith(`home-${size}-full-`));
    const strip = b.filter((file) => file.startsWith(`strip-${size}-`));
    if (old.length || strip.length) {
      parts.push(
        pair(
          `${size} wide (after: one screen at a time, as the fixed field is seen)`,
          stack(before, old),
          stack(after, strip),
        ),
      );
    }
  }

  parts.push('<h2>The pages, first screen</h2>');
  for (const pageName of [
    'home',
    'vision',
    'how-it-works',
    'about',
    'journal',
    'article',
    'pricing',
    'faq',
  ]) {
    for (const size of ['1440', '1280', '768', '390', '360']) {
      const name = `${pageName}-${size}-top.png`;
      if (has(a, name) || has(b, name)) {
        parts.push(
          pair(`${pageName}, ${size} wide`, img(before, has(a, name)), img(after, has(b, name))),
        );
      }
    }
  }

  parts.push('<h2>The pages, in full</h2>');
  for (const pageName of ['vision', 'how-it-works', 'about', 'journal', 'article', 'pricing']) {
    for (const size of ['1440', '390']) {
      const prefix = `${pageName}-${size}-full-`;
      const old = a.filter((file) => file.startsWith(prefix));
      const now = b.filter((file) => file.startsWith(prefix));
      if (old.length || now.length) {
        parts.push(pair(`${pageName}, ${size} wide`, stack(before, old), stack(after, now)));
      }
    }
  }

  const sequences = b.filter((file) => file.startsWith('seq-'));
  if (sequences.length) {
    parts.push('<h2>The eight motion experiences (after)</h2>');
    parts.push(
      `<div class="grid">${sequences
        .map((file) => `<figure><figcaption>${file}</figcaption>${img(after, file)}</figure>`)
        .join('')}</div>`,
    );
  }

  const videos = [...new Set([...a, ...b].filter((file) => file.endsWith('.webm')))];
  if (videos.length) {
    parts.push('<h2>A whole visit, recorded</h2>');
    for (const file of videos) {
      parts.push(
        pair(
          file,
          a.includes(file) ? `<video src="${before}/${file}" controls muted></video>` : '—',
          b.includes(file) ? `<video src="${after}/${file}" controls muted></video>` : '—',
        ),
      );
    }
  }

  await writeFile(
    path.join(review, 'index.html'),
    `<!doctype html><html lang="en"><head><meta charset="utf-8" />
<title>Nobody Gets Me: before and after</title>
<style>
  body { margin: 0; padding: 32px; background: #0b0e14; color: #f2f4f5; font: 15px/1.5 system-ui, sans-serif; }
  h1 { margin: 0 0 8px; } h2 { margin: 48px 0 16px; border-top: 1px solid #343e4b; padding-top: 24px; }
  h3 { margin: 24px 0 8px; font-size: 15px; color: #c7dcec; }
  .pair { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; align-items: start; }
  figure { margin: 0; } figcaption { font-size: 12px; text-transform: uppercase; letter-spacing: .1em; color: #d9f36a; margin-bottom: 6px; }
  img, video { display: block; width: 100%; height: auto; border: 1px solid #343e4b; }
  .stack img { border-top: 0; } .stack img:first-child { border-top: 1px solid #343e4b; }
  .grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(360px, 1fr)); gap: 16px; }
  .none { color: #778391; }
</style></head><body>
<h1>Nobody Gets Me: before and after</h1>
<p>Before: <code>${before}</code>. After: <code>${after}</code>. Captured in Chrome.</p>
${parts.join('\n')}
</body></html>`,
  );
  console.log(`Wrote ${path.join(review, 'index.html')}`);
}

await main();

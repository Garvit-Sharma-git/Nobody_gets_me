/*
 * Builds the website into website/ (Firebase Hosting's `site` target serves that folder as is).
 *
 *   npm run website:build
 *
 * It writes the pages, the journal, the stylesheet, the scripts, the vendored Three.js and GSAP,
 * the fonts, the sitemap and robots.txt. The rendered images (the journal covers, the Open Graph
 * images and the icons) come from `npm run website:render` and are kept in git.
 */
import { createHash } from 'node:crypto';
import { copyFile, mkdir, readdir, readFile, rm, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { minify } from 'terser';

import { securityHeaders } from '../../scripts/hosting-headers.mjs';
import { FACTS } from '../src/facts.mjs';
import { appIcon, ogKey, page } from '../src/layout.mjs';
import { frontMatter, render } from '../src/markdown.mjs';
import { THOUGHTS } from '../src/scripts/thoughts.mjs';
import { about } from '../src/pages/about.mjs';
import { home } from '../src/pages/home.mjs';
import { howItWorks } from '../src/pages/how-it-works.mjs';
import { contactPage, faqPage, pricingPage, privacyPage, termsPage } from '../src/pages/info.mjs';
import { articlePage, CATEGORIES, journalPage } from '../src/pages/journal.mjs';
import { vision } from '../src/pages/vision.mjs';

const site = fileURLToPath(new URL('..', import.meta.url));
const repo = path.resolve(site, '..');
const at = (...parts) => path.join(site, ...parts);
const modules = (...parts) => path.join(repo, 'node_modules', ...parts);

/** The journal, in the order it's published. The first is featured. */
export const ARTICLE_ORDER = [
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

const WORDS_PER_MINUTE = 230;

export async function loadArticles() {
  const folder = at('src', 'content', 'journal');
  const files = (await readdir(folder)).filter((file) => file.endsWith('.md'));
  const articles = [];
  for (const file of files) {
    const { data, body } = frontMatter(await readFile(path.join(folder, file), 'utf8'));
    const { html, headings, words } = render(body);
    const category = CATEGORIES.find((item) => item.name === data.category);
    if (!category) {
      throw new Error(`${file}: unknown category "${data.category}"`);
    }
    if (`${data.slug}.md` !== file) {
      throw new Error(`${file}: the slug must match the file name`);
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(data.date ?? '')) {
      throw new Error(`${file}: the date must be YYYY-MM-DD`);
    }
    for (const key of ['title', 'description', 'cta', 'ctaLabel']) {
      if (!data[key]) {
        throw new Error(`${file}: missing ${key}`);
      }
    }
    articles.push({
      ...data,
      related: data.related ?? [],
      category: category.name,
      categorySlug: category.slug,
      html,
      headings,
      words,
      readingTime: Math.max(1, Math.round(words / WORDS_PER_MINUTE)),
    });
  }
  const bySlug = new Map(articles.map((article) => [article.slug, article]));
  for (const article of articles) {
    for (const slug of article.related) {
      if (!bySlug.has(slug)) {
        throw new Error(`${article.slug}: related article "${slug}" doesn't exist`);
      }
    }
  }
  const ordered = ARTICLE_ORDER.map((slug) => bySlug.get(slug)).filter(Boolean);
  if (ordered.length !== articles.length) {
    throw new Error('Every article must be listed in ARTICLE_ORDER, and only once.');
  }
  return { articles: ordered, bySlug };
}

/** Every page on the site, with its source. */
export async function allPages() {
  const { articles, bySlug } = await loadArticles();
  const pages = [
    home,
    vision,
    about,
    howItWorks,
    journalPage(articles),
    ...articles.map((article) => articlePage(article, bySlug)),
    pricingPage,
    faqPage,
    privacyPage,
    termsPage,
    contactPage,
  ];
  return { pages, articles };
}

const fileFor = (route) => (route === '/' ? 'index.html' : `${route.slice(1)}.html`);

/** Strips comments and collapses whitespace; the stylesheet is hand-written and small. */
function compactCss(css) {
  return (
    css
      .replace(/\/\*[\s\S]*?\*\//g, '')
      .replace(/\s+/g, ' ')
      .replace(/\s*([{};,>])\s*/g, '$1')
      // Only after a colon: a space before one is part of a selector, as in '.bin :focus-visible'.
      .replace(/:\s+/g, ':')
      .replace(/;}/g, '}')
      .trim()
  );
}

const hash = (content) => createHash('sha256').update(content).digest('hex').slice(0, 10);

/**
 * The live site's Content-Security-Policy (firebase.json) runs an inline script only if its hash
 * is listed, so one that isn't would silently do nothing there. Data blocks such as JSON-LD never run.
 */
function refuseUnlistedScripts(route, html) {
  const policy = securityHeaders('site')['Content-Security-Policy'];
  for (const [, attributes, code] of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/g)) {
    if (/\bsrc=|type="application\/ld\+json"/.test(attributes)) {
      continue;
    }
    const source = `'sha256-${createHash('sha256').update(code).digest('base64')}'`;
    if (!policy.includes(source)) {
      throw new Error(`${route}: add ${source} to the site's script-src in firebase.json`);
    }
  }
  if (/<[^>]+\son[a-z]+\s*=|href="javascript:/i.test(html)) {
    throw new Error(`${route}: inline event handlers and javascript: links don't run on the site`);
  }
}

async function write(relative, content) {
  const file = at(relative);
  await mkdir(path.dirname(file), { recursive: true });
  await writeFile(file, content);
  return file;
}

async function exists(file) {
  try {
    await stat(file);
    return true;
  } catch {
    return false;
  }
}

async function clean() {
  for (const entry of await readdir(site)) {
    if (entry.endsWith('.html')) {
      await rm(at(entry));
    }
  }
  for (const generated of [
    'journal',
    'assets/css',
    'assets/js',
    'vendor',
    'fonts',
    'sitemap.xml',
    'robots.txt',
    'favicon.svg',
  ]) {
    await rm(at(generated), { recursive: true, force: true });
  }
}

export async function build({ quiet = false } = {}) {
  await clean();
  const versions = new Map();
  const asset = (url) => (versions.has(url) ? `${url}?v=${versions.get(url)}` : url);
  const remember = (url, content) => versions.set(url, hash(content));

  // Styles: the tokens first, then the base, then the components.
  const css = compactCss(
    (
      await Promise.all(
        ['tokens.css', 'base.css', 'components.css', 'hero.css', 'session.css', 'zine.css'].map(
          (name) => readFile(at('src', 'styles', name), 'utf8'),
        ),
      )
    ).join('\n'),
  );
  await write('assets/css/site.css', css);
  remember('/assets/css/site.css', css);

  // The Thought Field has its sixteen thoughts, each written once.
  if (THOUGHTS.length !== 16 || new Set(THOUGHTS.map((thought) => thought.text)).size !== 16) {
    throw new Error('The Thought Field needs its sixteen distinct thoughts.');
  }

  // Three.js, minified, keeping its own file names so its relative import still resolves.
  for (const [from, to] of [
    [['three', 'build', 'three.core.js'], 'vendor/three/three.core.js'],
    [['three', 'build', 'three.module.js'], 'vendor/three/three.module.js'],
  ]) {
    const source = await readFile(modules(...from), 'utf8');
    const { code } = await minify(source, {
      module: true,
      compress: { passes: 1 },
      mangle: true,
      format: { comments: /@license/ },
    });
    await write(to, code);
    remember(`/${to}`, code);
  }

  // Scripts. The field's modules import each other; each import carries the version of the
  // file it imports, so a changed thought never meets a cached engine.
  const scripts = [
    ['thoughts.mjs', true, 'thoughts.js'],
    ['field-gl.js', true],
    ['field.js', true],
    ['story.js', false],
    ['site.js', false],
    ['zine.js', false],
  ];
  for (const [name, isModule, output = name] of scripts) {
    let source = await readFile(at('src', 'scripts', name), 'utf8');
    source = source
      // By address rather than an import map, which would be an inline script the site's
      // Content-Security-Policy refuses. Only larger screens with motion and WebGL 2 fetch it.
      .replace("from 'three'", `from '${asset('/vendor/three/three.module.js')}'`)
      .replace("'./thoughts.mjs'", `'./thoughts.js?v=${versions.get('/assets/js/thoughts.js')}'`)
      .replace("'./field-gl.js'", `'./field-gl.js?v=${versions.get('/assets/js/field-gl.js')}'`);
    const { code } = await minify(source, {
      module: isModule,
      compress: { passes: 2 },
      mangle: true,
      format: { comments: false },
    });
    await write(`assets/js/${output}`, code);
    remember(`/assets/js/${output}`, code);
  }

  await copyFile(modules('three', 'LICENSE'), await write('vendor/three/LICENSE', ''));

  // GSAP and ScrollTrigger, as published.
  for (const name of ['gsap.min.js', 'ScrollTrigger.min.js']) {
    const code = await readFile(modules('gsap', 'dist', name));
    await write(`vendor/gsap/${name}`, code);
    remember(`/vendor/gsap/${name}`, code);
  }

  // Fonts, variable, Latin subset: Fraunces with its optical sizes (the app's own heading face),
  // and Inter.
  await write(
    'fonts/fraunces-opsz-wght.woff2',
    await readFile(
      modules('@fontsource-variable', 'fraunces', 'files', 'fraunces-latin-opsz-normal.woff2'),
    ),
  );
  await write(
    'fonts/fraunces-opsz-wght-italic.woff2',
    await readFile(
      modules('@fontsource-variable', 'fraunces', 'files', 'fraunces-latin-opsz-italic.woff2'),
    ),
  );
  await write(
    'fonts/inter-wght.woff2',
    await readFile(
      modules('@fontsource-variable', 'inter', 'files', 'inter-latin-wght-normal.woff2'),
    ),
  );
  for (const [pkg, name] of [
    ['fraunces', 'Fraunces-OFL.txt'],
    ['inter', 'Inter-OFL.txt'],
  ]) {
    const license = modules('@fontsource-variable', pkg, 'LICENSE');
    if (await exists(license)) {
      await write(`fonts/${name}`, await readFile(license));
    }
  }

  // The favicon: the app's own icon, the Untangle mark on deep teal.
  const favicon = appIcon();
  await write('favicon.svg', favicon);

  // Pages.
  const { pages, articles } = await allPages();
  const routes = [];
  for (const definition of pages) {
    const html = page({ ...definition, body: definition.body(), asset });
    refuseUnlistedScripts(definition.path, html);
    await write(fileFor(definition.path), html);
    routes.push(definition.path);
  }

  // A not-found page for Firebase Hosting; it isn't linked, listed or indexed.
  await write(
    '404.html',
    page({
      path: '/404',
      title: 'Page not found',
      description: 'This page doesn’t exist.',
      noindex: true,
      ogImage: '/assets/og/home.jpg',
      asset,
      body: `<section class="page-hero" aria-labelledby="missing-title">
  <div class="wrap">
    <p class="label">404</p>
    <h1 class="h-page" id="missing-title">This page doesn’t exist.</h1>
    <p class="hero__body">It may have moved. Everything else is a step away.</p>
    <p><a class="btn btn--primary" href="/">Go to the homepage</a></p>
  </div>
</section>`,
    }),
  );

  // Sitemap and robots.
  const today = new Date().toISOString().slice(0, 10);
  const bySlug = new Map(articles.map((article) => [`/journal/${article.slug}`, article]));
  const urls = routes.map((route) => {
    const article = bySlug.get(route);
    return `  <url><loc>${FACTS.site}${route === '/' ? '/' : route}</loc><lastmod>${
      article ? article.date : today
    }</lastmod></url>`;
  });
  await write(
    'sitemap.xml',
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>\n`,
  );
  await write('robots.txt', `User-agent: *\nAllow: /\n\nSitemap: ${FACTS.site}/sitemap.xml\n`);

  // Every local file a page points at must exist.
  const missing = new Set();
  for (const route of [...routes, '/404']) {
    const html = await readFile(at(route === '/404' ? '404.html' : fileFor(route)), 'utf8');
    for (const [, url] of html.matchAll(/(?:src|href|srcset|content)="(\/[^"#?\s,]+)/g)) {
      if (url.startsWith('/journal') || routes.includes(url) || url === '/') {
        continue;
      }
      if (!(await exists(at(url.slice(1))))) {
        missing.add(url);
      }
    }
    for (const [, set] of html.matchAll(/srcset="([^"]+)"/g)) {
      for (const candidate of set.split(',')) {
        const url = candidate.trim().split(/\s+/)[0];
        if (url.startsWith('/') && !(await exists(at(url.slice(1))))) {
          missing.add(url);
        }
      }
    }
  }

  if (!quiet) {
    console.log(`Built ${routes.length} pages, ${articles.length} articles, into ${site}`);
    for (const article of articles) {
      console.log(`  ${article.slug}: ${article.words} words, ${article.readingTime} min`);
    }
    if (missing.size) {
      console.log(`Missing files (run npm run website:render):\n  ${[...missing].join('\n  ')}`);
    }
  }
  return { routes, articles, missing: [...missing], ogKeys: routes.map(ogKey) };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const result = await build();
  if (result.missing.length && process.argv.includes('--strict')) {
    process.exit(1);
  }
}

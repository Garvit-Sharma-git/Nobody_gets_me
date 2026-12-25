/**
 * The frame every page shares: the head with its SEO and social tags, the floating navigation,
 * the full-screen mobile menu and the footer.
 */
import { FACTS } from './facts.mjs';
import { escape } from './markdown.mjs';

/** The Parallax Mark: two open 24 × 24 frames, the front one 8 units down and to the right. */
export function mark({ className = 'mark', title = null } = {}) {
  // Each frame is drawn from its bottom edge, around, and stops short of the bottom-right corner.
  const frame = (x, y) => `M${x + 19} ${y + 24}H${x}V${y}H${x + 24}V${y + 19}`;
  return `<svg class="${className}" viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" ${
    title ? `role="img" aria-label="${escape(title)}"` : 'aria-hidden="true" focusable="false"'
  }><path d="${frame(8, 8)}"/><path d="${frame(16, 16)}"/></svg>`;
}

/** Where a page's Open Graph image lives: home, vision, journal-<slug> and so on. */
export const ogKey = (path) => (path === '/' ? 'home' : path.slice(1).replace(/\//g, '-'));

export const NAV = [
  { href: '/how-it-works', label: 'How It Works' },
  { href: '/vision', label: 'Vision' },
  { href: '/journal', label: 'Journal' },
  { href: '/pricing', label: 'Pricing' },
];

/** A link into the live web app: sign-up or log-in. `data-app-link` lets previews point elsewhere. */
export function appLink({ path, label, className, track }) {
  return `<a class="${className}" href="${FACTS.appUrl}${path}" data-app-link data-path="${path}"${
    track ? ` data-track="${track}"` : ''
  }>${label}</a>`;
}

export const startFree = (className = 'btn btn--primary', track = null) =>
  appLink({ path: FACTS.signUpPath, label: 'Start Free', className, track });

const logIn = (className = 'nav__login') =>
  appLink({ path: FACTS.logInPath, label: 'Log in', className });

/**
 * Pauses and resumes everything that moves on its own or with the scroll (WCAG 2.2.2). Its
 * accessible name is always "Pause motion"; aria-pressed says whether it's held. The visible
 * tip (aria-hidden) reads "Resume motion" while it is.
 */
const motionToggle = (className = '') =>
  `<button class="motion-toggle ${className}" type="button" aria-pressed="false" aria-label="Pause motion" data-motion-toggle>
      <svg viewBox="0 0 24 24" aria-hidden="true"><path class="motion-toggle__pause" d="M9 6v12M15 6v12" /><path class="motion-toggle__play" d="M8 6l10 6-10 6z" /></svg>
      <span class="motion-toggle__tip" aria-hidden="true" data-motion-tip>Pause motion</span>
    </button>`;

function header(path, { motion = false } = {}) {
  const links = NAV.map(
    (item) =>
      `<a href="${item.href}" data-track="navigation_click"${
        path === item.href || path.startsWith(`${item.href}/`) ? ' aria-current="page"' : ''
      }>${item.label}</a>`,
  ).join('');
  return `<a class="skip" href="#main">Skip to content</a>
<header class="nav" data-nav>
  <div class="nav__inner">
    <a class="brand" href="/" aria-label="Nobody Gets Me, home">${mark()}<span class="brand__word">Nobody Gets Me</span></a>
    <nav class="nav__links" aria-label="Main">${links}</nav>
    <div class="nav__actions">${motion ? motionToggle() : ''}${logIn()}${startFree('btn btn--primary btn--sm', 'navigation_click')}</div>
    ${motion ? motionToggle('motion-toggle--compact') : ''}
    <button class="nav__toggle" type="button" aria-expanded="false" aria-controls="menu" aria-label="Open menu" data-menu-open>
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 8h16M4 16h16" /></svg>
    </button>
  </div>
</header>
<div class="menu" id="menu" role="dialog" aria-modal="true" aria-label="Menu" hidden data-menu>
  <div class="menu__top">
    <a class="brand" href="/" aria-label="Nobody Gets Me, home">${mark()}<span class="brand__word">Nobody Gets Me</span></a>
    <button class="menu__close" type="button" aria-label="Close menu" data-menu-close>
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
    </button>
  </div>
  <nav class="menu__links" aria-label="Main">${links}${logIn('menu__login')}</nav>
  <div class="menu__cta">${startFree('btn btn--primary btn--block', 'navigation_click')}</div>
</div>`;
}

function footer() {
  const year = new Date().getFullYear();
  return `<footer class="footer">
  <div class="wrap footer__inner">
    <div class="footer__brand">
      <a class="brand" href="/" aria-label="Nobody Gets Me, home">${mark()}<span class="brand__word">Nobody Gets Me</span></a>
      <p>${FACTS.tagline}</p>
      <div class="footer__ctas">${logIn('btn btn--ghost btn--sm')}${startFree('btn btn--primary btn--sm')}</div>
    </div>
    <nav class="footer__cols" aria-label="Footer">
      <div><h2>Product</h2><a href="/how-it-works">How It Works</a><a href="/pricing">Pricing</a><a href="/faq">FAQ</a></div>
      <div><h2>Explore</h2><a href="/vision">Vision</a><a href="/about">About</a><a href="/journal">Journal</a></div>
      <div><h2>Trust</h2><a href="/privacy">Privacy</a><a href="/terms">Terms</a><a href="/contact">Contact</a></div>
    </nav>
  </div>
  <div class="wrap footer__word" aria-hidden="true">Nobody Gets Me</div>
  <div class="wrap footer__base">
    <p>© ${year} Nobody Gets Me</p>
    <p>Not therapy, and not for emergencies. If you might be in danger, contact your local emergency number.</p>
  </div>
</footer>`;
}

/**
 * A whole page. `scripts` lists what it needs beyond the shared script: `gsap` for timeline
 * sequences, `scroll` for ScrollTrigger as well, `story` for the homepage's one scroll story
 * (story.js), `field` for the Thought Field (and its pause control), and `gl` for its WebGL
 * depth (homepage).
 */
export function page({
  path,
  title,
  description,
  body,
  asset,
  ogImage,
  noindex = false,
  ogType = 'website',
  jsonLd = [],
  scripts = [],
  bodyClass = '',
  story = false,
}) {
  const url = `${FACTS.site}${path === '/' ? '/' : path}`;
  const og = ogImage ?? `/assets/og/${ogKey(path)}.jpg`;
  const fullTitle = path === '/' ? `${FACTS.name} · ${FACTS.tagline}` : `${title} · ${FACTS.name}`;
  const ld = [
    {
      '@context': 'https://schema.org',
      '@type': 'Organization',
      name: FACTS.name,
      url: FACTS.site,
      logo: `${FACTS.site}/assets/brand/icon-512.png`,
      slogan: FACTS.tagline,
    },
    ...jsonLd,
  ];
  const field = scripts.includes('field');
  const gl = scripts.includes('gl');
  const storyScript = scripts.includes('story');
  const scroll = scripts.includes('scroll') || storyScript;
  const gsap = scripts.includes('gsap') || scroll;
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>${escape(fullTitle)}</title>
<meta name="description" content="${escape(description)}" />
${noindex ? '<meta name="robots" content="noindex" />' : `<link rel="canonical" href="${url}" />`}
<meta name="theme-color" content="#11151D" />
<meta name="app-url" content="${FACTS.appUrl}" />
<meta property="og:site_name" content="${FACTS.name}" />
<meta property="og:title" content="${escape(title)}" />
<meta property="og:description" content="${escape(description)}" />
<meta property="og:url" content="${url}" />
<meta property="og:type" content="${ogType}" />
<meta property="og:image" content="${FACTS.site}${og}" />
<meta property="og:image:alt" content="${escape(title)}, ${FACTS.name}" />
<meta property="og:image:width" content="1200" />
<meta property="og:image:height" content="630" />
<meta name="twitter:card" content="summary_large_image" />
<link rel="icon" href="/favicon.svg" type="image/svg+xml" />
<link rel="icon" href="/favicon.png" sizes="32x32" type="image/png" />
<link rel="apple-touch-icon" href="/assets/brand/icon-180.png" />
<link rel="preload" href="/fonts/space-grotesk-wght.woff2" as="font" type="font/woff2" crossorigin />
<link rel="preload" href="/fonts/inter-wght.woff2" as="font" type="font/woff2" crossorigin />
<link rel="stylesheet" href="${asset('/assets/css/site.css')}" />
${
  gl
    ? // Larger screens with motion and WebGL 2 draw particles behind the Thought Field; only
      // they fetch Three.js, once the thoughts are already moving, so it never holds up the page.
      `<script type="importmap">{"imports":{"three":"${asset('/vendor/three/three.module.js')}"}}</script>\n`
    : ''
}<script>document.documentElement.classList.add('js');</script>
${ld.map((item) => `<script type="application/ld+json">${JSON.stringify(item)}</script>`).join('\n')}
</head>
<body class="${bodyClass}">
${header(path, { motion: field })}
<main id="main"${story ? ' data-story' : ''}>
${body}
</main>
${footer()}
${gsap ? `<script src="${asset('/vendor/gsap/gsap.min.js')}" defer></script>` : ''}
${scroll ? `<script src="${asset('/vendor/gsap/ScrollTrigger.min.js')}" defer></script>` : ''}
${storyScript ? `<script src="${asset('/assets/js/story.js')}" defer></script>` : ''}
<script src="${asset('/assets/js/site.js')}" defer></script>
${field ? `<script type="module" src="${asset('/assets/js/field.js')}" async></script>` : ''}
</body>
</html>
`;
}

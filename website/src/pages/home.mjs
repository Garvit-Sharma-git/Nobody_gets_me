/*
 * The homepage, as a dithered collage: cut-out paper scraps, tape and stickers on stippled,
 * risograph-style grain (zine.css), with one pixel lotus and one brain telling the story as you
 * scroll (zine.js):
 *
 *   hero      on ink, held on screen: a large brain of small shells (brain-pieces.js) over a
 *             pink pixel lotus. As you scroll it turns to face you and crosses the screen, breaks
 *             into pieces, and comes together over the open lotus, once round (360°)
 *   call      the brain jumps into the page, now a comic character with eyes, hands and legs,
 *             and lands on the call: a looping picture of a call, and three reasons to talk
 *   familiar  five scraps (a foggy head, a choice, blunt thoughts, a thought left halfway, no
 *             words for it); the brain hops to each one and points at it
 *   matters   why it matters: an unfinished thought is hard to say
 *   start     the last call to action, the brain pointing at it
 *
 * Every place the brain goes is a `data-brain-spot` inside a `data-brain-zone`: the brain moves
 * to a zone's spot once the zone's top passes the middle of the screen. The spot's CSS says how
 * it stands there (--brain-pose, --brain-face, --brain-scale). The brain never speaks, has no
 * name, and is the visitor's own mind, never the guide. It's decoration: aria-hidden, no taps.
 * With reduced motion, or without scripts, a still brain stands at every spot instead.
 */
import { FACTS } from '../facts.mjs';
import { appLink, startFree, UNTANGLE } from '../layout.mjs';

const INK = '#1f1d1a';
const PINK = '#ff8fbd';
const PINK_LIGHT = '#ffc2da';
const PINK_DEEP = '#e0508f';
const PINK_LINE = '#b8296a';

/** The brain's outline, seen from the front: scalloped on top and at the sides, flatter below. */
function brainOutline() {
  const cx = 100;
  const cy = 96;
  const rx = 76;
  const ry = 56;
  const bumps = 14;
  const start = -Math.PI / 2 + Math.PI / bumps;
  const points = Array.from({ length: bumps }, (_, i) => {
    const a = start + (i * 2 * Math.PI) / bumps;
    return [cx + rx * Math.cos(a), cy + ry * Math.sin(a), a];
  });
  const f = (n) => n.toFixed(1);
  let d = `M${f(points[0][0])} ${f(points[0][1])}`;
  for (let i = 0; i < bumps; i++) {
    const [x1, y1] = points[i];
    const [x2, y2, a2] = points[(i + 1) % bumps];
    const chord = Math.hypot(x2 - x1, y2 - y1);
    // Below the middle, the lobes flatten out.
    const lower = Math.sin(a2) > 0.55 && Math.sin(points[i][2]) > 0.55;
    const r = chord * (lower ? 1.15 : 0.56);
    d += ` A${f(r)} ${f(r)} 0 0 1 ${f(x2)} ${f(y2)}`;
  }
  return `${d}Z`;
}

const BRAIN = brainOutline();

/** The folds, drawn on the left and mirrored to the right; the fissure down the middle. */
const FOLDS_LEFT = [
  'M44 90C52 82 62 84 66 92',
  'M58 60C66 64 68 74 62 80',
  'M40 116C50 122 58 120 62 112',
  'M74 48C80 54 86 54 90 48',
  'M58 136C66 130 76 132 80 140',
];
const mirror = (d) =>
  d.replace(/(-?\d+(?:\.\d+)?) (-?\d+(?:\.\d+)?)/g, (_, x, y) => `${200 - Number(x)} ${y}`);
const FOLDS = [...FOLDS_LEFT, ...FOLDS_LEFT.map(mirror), 'M100 40C96 50 104 58 100 68'].join('');

const glove = (x, y) =>
  `<circle cx="${x}" cy="${y}" r="11" fill="#fff" stroke="${INK}" stroke-width="4"/><circle cx="${x - 7}" cy="${y - 6}" r="4.5" fill="#fff" stroke="${INK}" stroke-width="3.5"/>`;

/**
 * The brain. Plain, it's only the brain (the hero's). Comic (`.is-comic`), it grows eyes, a
 * mouth, rubber-hose arms with white gloves and legs with sneakers. Its right arm has three
 * poses, picked by data-pose: rest, point and wave. Facing left is the whole of it mirrored.
 */
export function brain({ id, comic = false, pose = 'rest', className = '' }) {
  return `<svg class="brain${comic ? ' is-comic' : ''}${className ? ` ${className}` : ''}" data-pose="${pose}" viewBox="-40 -20 280 240" aria-hidden="true" focusable="false">
  <defs>
    <pattern id="${id}-dither" width="6" height="6" patternUnits="userSpaceOnUse"><rect width="6" height="6" fill="${PINK}"/><rect width="3" height="3" fill="${PINK_DEEP}"/><rect x="3" y="3" width="3" height="3" fill="${PINK_DEEP}"/></pattern>
    <clipPath id="${id}-clip"><path d="${BRAIN}"/></clipPath>
  </defs>
  <g class="brain__limbs" fill="none" stroke="${INK}" stroke-width="5" stroke-linecap="round">
    <g class="brain__leg brain__leg--l"><path d="M86 144C84 160 80 172 78 184"/><ellipse cx="70" cy="190" rx="15" ry="8" fill="${INK}"/><path d="M58 193h24" stroke="#fff" stroke-width="2.5"/></g>
    <g class="brain__leg brain__leg--r"><path d="M114 144C116 160 120 172 122 184"/><ellipse cx="130" cy="190" rx="15" ry="8" fill="${INK}"/><path d="M118 193h24" stroke="#fff" stroke-width="2.5"/></g>
    <g class="brain__arm brain__arm--l"><path d="M34 116C16 122 10 138 14 150"/>${glove(14, 156)}</g>
    <g class="brain__arm brain__arm--r">
      <g class="brain__hand brain__hand--rest"><path d="M166 116C184 122 190 138 186 150"/>${glove(186, 156)}</g>
      <g class="brain__hand brain__hand--point"><path d="M166 112C182 108 194 106 204 104"/><rect x="208" y="98.5" width="24" height="10" rx="5" fill="#fff" stroke="${INK}" stroke-width="3.5"/><circle cx="208" cy="105" r="10" fill="#fff" stroke="${INK}" stroke-width="4"/></g>
      <g class="brain__hand brain__hand--wave"><path d="M166 108C182 98 190 82 188 66"/>${glove(188, 58)}</g>
    </g>
  </g>
  <g class="brain__body">
    <path d="${BRAIN}" fill="url(#${id}-dither)"/>
    <g clip-path="url(#${id}-clip)"><path d="${BRAIN}" fill="${PINK}" transform="translate(-8 -9)"/><path d="${BRAIN}" fill="${PINK_LIGHT}" transform="translate(-30 -34) scale(1.05)" opacity="0.9"/></g>
    <path d="${FOLDS}" fill="none" stroke="${PINK_LINE}" stroke-width="4" stroke-linecap="round"/>
    <path d="${BRAIN}" fill="none" stroke="${INK}" stroke-width="5" stroke-linejoin="round"/>
  </g>
  <g class="brain__face">
    <g class="brain__eyes" stroke="${INK}" stroke-width="4"><ellipse cx="80" cy="100" rx="14" ry="17" fill="#fff"/><ellipse cx="120" cy="100" rx="14" ry="17" fill="#fff"/><circle class="brain__pupil" cx="85" cy="103" r="6.5" fill="${INK}" stroke="none"/><circle class="brain__pupil" cx="125" cy="103" r="6.5" fill="${INK}" stroke="none"/></g>
    <path d="M92 127Q100 134 108 127" fill="none" stroke="${INK}" stroke-width="4" stroke-linecap="round"/>
  </g>
</svg>`;
}

/** A place the brain goes. Its still copy shows only with reduced motion or without scripts. */
const spot = (name, className, pose) =>
  `<span class="brain-spot ${className}" data-brain-spot="${name}" aria-hidden="true"><span class="brain-spot__still">${brain({ id: `still-${name}`, comic: true, pose })}</span></span>`;

const tape = (className = '') => `<span class="tape ${className}" aria-hidden="true"></span>`;

export const CALL_POINTS = [
  ['Faster than typing.', 'Say it the way it comes out. No drafting, no deleting.'],
  ['No one taking sides.', 'It doesn’t judge or decide for you. One question at a time.'],
  ['Hear your own patterns.', 'Out loud, you start to notice the habits behind your thoughts.'],
];

/** Five ways a thought gets stuck. Each names a thought, never a person. */
export const FAMILIAR = [
  {
    tag: 'brain fog',
    title: 'Your head feels foggy.',
    line: 'The thought is there. It just won’t come into focus.',
    doodle: 'fog',
  },
  {
    tag: 'decisions',
    title: 'You can’t pick a way.',
    line: 'Every option looks fine, and none of them feels right.',
    doodle: 'fork',
  },
  {
    tag: 'focus',
    title: 'Your thoughts feel blunt.',
    line: 'You start a point and lose the end of it.',
    doodle: 'blur',
  },
  {
    tag: 'unfinished',
    title: 'A thought got left halfway.',
    line: 'It never got its time, so it keeps coming back.',
    doodle: 'half',
  },
  {
    tag: 'words',
    title: 'You can’t find the words.',
    line: 'You know what you feel. Saying it is the hard part.',
    doodle: 'words',
  },
];

/** Small ink doodles, one per scrap, with a halftone fill. Decorative. */
const DOODLES = {
  fog: '<path d="M10 30h44M16 40h40M8 50h36M22 20h26" /><circle cx="50" cy="50" r="3" class="fill" />',
  fork: '<path d="M32 58V36M32 36L14 14M32 36l18-22M14 14h8M14 14v8M50 14h-8M50 14v8" />',
  blur: '<circle cx="32" cy="34" r="20" stroke-dasharray="3 5" /><circle cx="32" cy="34" r="9" class="fill" />',
  half: '<path d="M32 12a22 22 0 1 0 22 22" /><path d="M54 34a22 22 0 0 0-22-22" stroke-dasharray="2 6" /><circle cx="54" cy="34" r="3.5" class="fill" />',
  words:
    '<path d="M10 14h44v28H30l-10 10V42H10z" /><path d="M18 24c4-4 6 4 10 0s6 4 10 0 6 4 8 0" />',
};
const doodle = (name) =>
  `<svg class="scrap__doodle" viewBox="0 0 64 64" aria-hidden="true" focusable="false">${DOODLES[name]}</svg>`;

/** A few outlined triangles adrift behind the hero's brain, like shells that got away. */
const TRIANGLES = [1, 2, 3, 4, 5]
  .map(
    (n) =>
      `<svg class="zhero__tri zhero__tri--${n}" viewBox="0 0 40 40" aria-hidden="true" focusable="false"><path d="M6 10L34 14L18 34ZM6 10L20 19L34 14M20 19L18 34" /></svg>`,
  )
  .join('');

export const home = {
  path: '/',
  title: 'Nobody Gets Me',
  description:
    'Clarity before you react. Talk through what’s on your mind, out loud, with no one taking sides, and start to notice how you think.',
  scripts: ['zine'],
  bodyClass: 'page-home page-zine',
  body: () => `
<section class="zhero" aria-labelledby="hero-title" data-zhero data-brain-zone="hero">
  <div class="zhero__stage">
    <canvas class="dither" data-dither="hero" aria-hidden="true"></canvas>
    ${TRIANGLES}
    <canvas class="zhero__pieces" data-brain-pieces aria-hidden="true"></canvas>
    <div class="lotus" data-lotus>
      <div class="lotus__art" data-lotus-art>
        <canvas class="lotus__layer" data-lotus-back aria-hidden="true"></canvas>
        <canvas class="lotus__layer" data-lotus-front aria-hidden="true"></canvas>
      </div>
    </div>
    <div class="zhero__brain" data-hero-brain data-brain-spot="hero">${brain({ id: 'hero' })}</div>
    <div class="wrap zhero__inner">
      <div class="zhero__copy" data-beat="open">
        <p class="sticker sticker--butter zhero__sticker">Clarity before you react.</p>
        <h1 class="zhero__title" id="hero-title">Get to know <em class="marker">how you think.</em></h1>
        <p class="zhero__body">Talk through what’s on your mind, out loud, with no one taking sides. Start to notice your own thinking patterns.</p>
        <div class="zhero__ctas">
          ${startFree('btn btn--primary btn--lg', 'hero_cta_click')}
          <a class="btn btn--ghost btn--lg" href="#call" data-track="hero_cta_click">See a call</a>
        </div>
        <p class="zhero__note">Free to start. Not therapy, and never a stand-in for it.</p>
      </div>
      <div class="zbeat zbeat--side" data-beat="turn">
        <h2 class="ztitle">See it from <em class="marker">another side.</em></h2>
        <p class="zlead">The same thought can look different when you turn it over.</p>
      </div>
      <div class="zbeat zbeat--middle" data-beat="pieces">
        <h2 class="ztitle">Some days it’s all <em class="marker">in pieces.</em></h2>
        <p class="zlead">Half-thoughts, what-ifs, things you meant to say.</p>
      </div>
      <div class="zbeat zbeat--start" data-beat="whole">
        <h2 class="ztitle">Talk it through, <em class="marker">piece by piece.</em></h2>
        <p class="zlead">One question at a time, until it’s clearer.</p>
      </div>
    </div>
    <p class="zhero__hint" aria-hidden="true"><span>scroll</span><svg viewBox="0 0 24 24"><path d="M12 4v15M6 13l6 6 6-6" /></svg></p>
  </div>
</section>

<section class="zcall" id="call" aria-labelledby="call-title" data-brain-zone="call">
  <canvas class="dither" data-dither="call" aria-hidden="true"></canvas>
  <div class="wrap zcall__inner">
    <figure class="polaroid" role="img" aria-label="A call in the app, looping: the voice’s light pulses while it talks, and the bars move with whoever is speaking.">
      ${tape('tape--left')}${tape('tape--right')}
      ${spot('call', 'brain-spot--call', 'wave')}
      <div class="polaroid__frame"><canvas class="polaroid__gif" data-call-gif data-mark="${UNTANGLE}" aria-hidden="true"></canvas></div>
      <figcaption class="polaroid__caption" aria-hidden="true">a call, out loud</figcaption>
    </figure>
    <div class="zcall__copy">
      <p class="sticker sticker--pink">Talk it out loud</p>
      <h2 class="ztitle" id="call-title">Some thoughts only untangle <em class="marker">out loud.</em></h2>
      <ol class="points">${CALL_POINTS.map(
        ([title, text], index) =>
          `<li class="points__item"><span class="points__n" aria-hidden="true">${index + 1}</span><div><h3>${title}</h3><p>${text}</p></div></li>`,
      ).join('')}</ol>
      <div class="zcall__start">
        ${appLink({ path: FACTS.signUpPath, label: 'Try a call free', className: 'btn btn--primary btn--lg' })}
        <p class="zfine">Calls are in the free plan. The audio is never kept.</p>
      </div>
    </div>
  </div>
</section>

<section class="zfamiliar" aria-labelledby="familiar-title">
  <canvas class="dither" data-dither="familiar" aria-hidden="true"></canvas>
  <div class="wrap">
    <header class="zhead">
      <p class="sticker sticker--butter">Sound familiar?</p>
      <h2 class="ztitle" id="familiar-title">Some thoughts never <em class="marker">get finished.</em></h2>
    </header>
    <ol class="scraps">${FAMILIAR.map(
      (
        item,
        index,
      ) => `<li class="scraps__item scraps__item--${index % 2 ? 'right' : 'left'}" data-brain-zone="familiar-${index + 1}">
        <article class="scrap scrap--${index + 1}">
          ${tape()}
          ${spot(`familiar-${index + 1}`, `brain-spot--scrap brain-spot--${index % 2 ? 'left' : 'right'}`, 'point')}
          <span class="sticker sticker--small scrap__tag">${item.tag}</span>
          ${doodle(item.doodle)}
          <h3 class="scrap__title">${item.title}</h3>
          <p class="scrap__line">${item.line}</p>
        </article>
      </li>`,
    ).join('')}</ol>
  </div>
</section>

<section class="zmatters" aria-labelledby="matters-title" data-brain-zone="matters">
  <div class="wrap">
    <div class="torn">
      ${spot('matters', 'brain-spot--matters', 'point')}
      <p class="sticker sticker--pink">Why it matters</p>
      <h2 class="zstatement" id="matters-title">A thought you haven’t finished is <em class="marker">hard to say.</em></h2>
      <p class="zlead">So it comes out wrong, or not at all. Talk it through first, one question at a time.</p>
    </div>
  </div>
</section>

<section class="zstart" aria-labelledby="start-title" data-brain-zone="start">
  <canvas class="dither" data-dither="start" aria-hidden="true"></canvas>
  <div class="wrap zstart__inner">
    <p class="sticker sticker--butter">Clarity before you react.</p>
    <h2 class="ztitle ztitle--big" id="start-title">Finish the thought.</h2>
    <p class="zlead">Then decide what to say, if anything.</p>
    <div class="zstart__action">
      ${startFree('btn btn--primary btn--xl')}
      ${spot('start', 'brain-spot--start', 'point')}
    </div>
    <p class="zfine"><a class="text-link" href="/pricing">See pricing</a></p>
  </div>
</section>

<div class="brain-runner" data-brain-runner aria-hidden="true"><div class="brain-runner__flip"><div class="brain-runner__squash"><div class="brain-runner__spin"><div class="brain-runner__bob">${brain({ id: 'runner' })}</div></div></div></div></div>
`,
};

/*
 * The Thought Field: one small moment, and the thoughts it sets off.
 *
 * Every thought is real text in the page (so it stays sharp and needs no 3D library), placed
 * in a shallow 3D space and drawn through one camera: depth gives it size, light and parallax.
 * On the homepage the field is one fixed layer behind the whole page, and where it is in the
 * story comes from one place, the homepage's story progress (story.js), never from its own
 * reading of the scroll:
 *
 *   0 hero        0–15%   the thoughts arrive and crowd around the message
 *   1 meanings   15–30%   they gather into three possible readings
 *   2 facts      30–45%   the message settles as the fact; the thoughts float by the assumptions
 *   3 process    45–65%   one thought steps out at each stage as you reach it; the rest fall back
 *   4 card       65–85%   they gather round the Clarity Card and go into it, row by row
 *   5 breath     85–92%   a pause, and what the app is: they come out and step back, quiet
 *   6 resolve    92–100%  a few calm ones remain, ordered, around the last call to action
 *
 * The page's words, controls and cards are kept clear: a thought steps aside from the hero's
 * words, and anywhere else it fades out before it would touch them. Larger screens add
 * field-gl.js (Three.js): drifting particles and fine connection lines in the same space,
 * through the same camera. Phones get the same field and the same story without it.
 * With reduced motion the field is a still composition in the hero, and nothing moves.
 */
import { MOMENT, RESOLVED_THOUGHTS, SCENARIO_THOUGHTS, THOUGHTS } from './thoughts.mjs';

const root = document.documentElement;
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
const wideScreen = window.matchMedia('(min-width: 768px)');
// Under 1024px there's no room beside the hero's words, so the thoughts stack above and below.
const roomBeside = window.matchMedia('(min-width: 1024px)');

const clamp = (value, min = 0, max = 1) => Math.min(max, Math.max(min, value));
const lerp = (a, b, t) => a + (b - a) * t;
const easeOut = (t) => 1 - Math.pow(1 - t, 3);
const easeIn = (t) => t * t * t;
const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const smooth = (edge0, edge1, x) => {
  const t = clamp((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
};

/** The camera: it looks straight into the scene; z is depth, negative further away. */
const CAMERA = { z: 8, fov: 40 };
export const fieldCamera = CAMERA;

/** How close a thought may come to the page's words and controls before it has faded out. */
const CLEARANCE = 14;

/** Under 1024px, the order the thoughts are packed in: the prominent ones nearest the moment. */
const STACK = [1, 3, 0, 2, 11, 6, 4, 9, 5, 7, 10, 15, 12, 14, 13, 8];
const STACK_DEPTH = { 1: 0.2, 2: -0.2, 3: -0.6 };

/**
 * Packs the thoughts into rows, as many to a row as fit side by side, and deals the rows out
 * above and below the moment in turn, nearest first, so the prominent ones never cover each
 * other. If the band is short, the smaller thoughts are drawn a little smaller first; only
 * then do the rows close up.
 */
function packStack(ctx, sizeOf) {
  const moment = ctx.anchors.moment ?? { x: ctx.W / 2, y: ctx.H / 2, w: 0, h: 0 };
  const band = ctx.anchors.band ?? moment;
  const usable = Math.min(ctx.W - 24, 720);
  const clear = 50;
  const room = Math.max(60, band.h / 2 - clear - 4);
  const gap = 12;
  const spacing = 7;
  const pack = (scale) => {
    const sized = (i) => {
      const [w, h] = sizeOf(i);
      const s = THOUGHTS[i].tier === 1 ? Math.max(0.9, scale) : scale;
      return [w * s, h * s, s];
    };
    const rows = [];
    const left = [...STACK];
    while (left.length) {
      const first = left.shift();
      const items = [first];
      let width = sized(first)[0];
      for (let k = 0; k < left.length && items.length < 3;) {
        const [w] = sized(left[k]);
        if (width + gap + w <= usable) {
          items.push(left.splice(k, 1)[0]);
          width += gap + w;
        } else {
          k++;
        }
      }
      rows.push({ items, width, h: Math.max(...items.map((i) => sized(i)[1])) });
    }
    const sides = { above: [], below: [] };
    rows.forEach((row, r) => sides[r % 2 === 0 ? 'above' : 'below'].push(row));
    const need = Math.max(
      ...Object.values(sides).map(
        (list) => list.reduce((sum, row) => sum + row.h, 0) + spacing * (list.length - 1),
      ),
    );
    return { sides, need, sized };
  };
  let packed = pack(1);
  for (const scale of [0.94, 0.88, 0.82]) {
    if (packed.need <= room) {
      break;
    }
    packed = pack(scale);
  }
  const { sides, sized } = packed;
  const spots = [];
  for (const [side, list] of Object.entries(sides)) {
    const dir = side === 'above' ? -1 : 1;
    const total = list.reduce((sum, row) => sum + row.h, 0) + spacing * (list.length - 1);
    const fit = Math.min(1, room / total);
    let y = clear;
    list.forEach((row, r) => {
      const h = row.h * fit;
      const cy = y + h / 2;
      y += h + spacing * fit;
      // The row's thoughts share the width evenly, and a lone one swings to one side or the other.
      const spare = usable - row.width;
      const share = row.items.length > 1 ? spare / (row.items.length - 1) : 0;
      const swing =
        row.items.length === 1
          ? Math.min(spare / 2, usable * 0.14) * ((r + (dir < 0 ? 0 : 1)) % 2 === 0 ? -1 : 1)
          : 0;
      let x = moment.x - usable / 2 + (row.items.length === 1 ? spare / 2 + swing : 0);
      for (const item of row.items) {
        const [w, , s] = sized(item);
        spots[item] = { x: x + w / 2, y: moment.y + dir * cy, o: 1, s };
        x += w + (row.items.length > 1 ? Math.min(share, 40) + gap : 0);
      }
      // Rows of several sit centred as a group.
      if (row.items.length > 1) {
        const used = x - (moment.x - usable / 2) - Math.min(share, 40) - gap;
        const shift = (usable - used) / 2;
        for (const item of row.items) {
          spots[item].x += shift;
        }
      }
    });
  }
  return spots;
}

/** The tentative readings, which come forward for a moment during the opening. */
const READINGS = [1, 4, 9, 14];

/** When the hero's thoughts arrive (seconds), and how long each takes. */
const ENTRY = THOUGHTS.map((thought, index) => {
  const order = [0, 1, 2, 3, 11, 6, 4, 5, 7, 9, 10, 12, 15, 8, 13, 14].indexOf(index);
  const base = thought.tier === 1 ? 1.3 : thought.tier === 2 ? 3.1 : 4.6;
  return { at: base + order * 0.2, takes: 1.5 + (index % 4) * 0.35 };
});
const INTRO_SECONDS = 9.4;

/**
 * The Clarity Card's rows, and the thoughts that go into each one. Each row comes in from its
 * own side (the last from below), and its thoughts wait on that side until it does.
 */
const ROW_SIDE = [-1, 1, -1, 1, -1, 1, 0];
const ROW_OF = [0, 1, 0, 1, 2, 3, 2, 3, 2, 3, 4, 5, 4, 5, 6, 6];

/* ------------------------------------------------------------------------------------------ */

function rectIn(element, frame) {
  if (!element) {
    return null;
  }
  const r = element.getBoundingClientRect();
  return {
    x: r.left - frame.left + r.width / 2,
    y: r.top - frame.top + r.height / 2,
    w: r.width,
    h: r.height,
    top: r.top - frame.top,
    bottom: r.bottom - frame.top,
  };
}

/** A target: where a thought should be, in layer px (x, y), its depth, tilt, scale and light. */
const target = (x, y, z = 0, r = 0, s = 1, o = 1) => ({ x, y, z, r, s, o });

function mix(a, b, t) {
  return {
    x: lerp(a.x, b.x, t),
    y: lerp(a.y, b.y, t),
    z: lerp(a.z, b.z, t),
    r: lerp(a.r, b.r, t),
    s: lerp(a.s, b.s, t),
    o: lerp(a.o, b.o, t),
  };
}

/* ------------------------------------------------------------------------------------------ */
/* Layouts: for each state, where every thought goes                                          */
/* ------------------------------------------------------------------------------------------ */

function heroLayout(i, ctx) {
  const thought = THOUGHTS[i];
  const anchor = ctx.anchors.moment ?? { x: ctx.W / 2, y: ctx.H / 2 };
  let point;
  if (ctx.stacked) {
    // Packed in rows above and below the moment, from each thought's real size.
    const spot = ctx.stack?.[i];
    point = spot
      ? target(spot.x, spot.y, STACK_DEPTH[thought.tier], thought.r * 0.6, spot.s, spot.o)
      : target(anchor.x, anchor.y, -6, 0, 0.5, 0);
  } else {
    point = target(
      anchor.x + thought.u * ctx.W * 0.5,
      anchor.y - thought.v * ctx.H * 0.44,
      thought.z,
      thought.r,
    );
  }
  // Once a fixed layer's hero has gone, its thoughts step back to the edges and wait there.
  return ctx.away ? mix(point, edgeLayout(i, ctx, { o: 0.34, z: -4 }), ctx.away) : point;
}

/** An anchor's height, kept within the screen, so thoughts linger as their chapter leaves. */
const onScreen = (y, ctx) => clamp(y, ctx.H * 0.2, ctx.H * 0.8);

/**
 * The edges of the scene: where thoughts wait once they've been set aside, small and far
 * back, in two loose columns that hold still while the page moves past them.
 */
function edgeLayout(i, ctx, { o = 0.3, z = -4.5 } = {}) {
  const right = i % 2 === 1;
  const row = Math.floor(i / 2);
  const inset = (ctx.narrow ? 0.02 : 0.06) + (row % 2) * 0.025;
  return target(
    right ? ctx.W * (1 - inset) : ctx.W * inset,
    ctx.H * (0.16 + row * 0.1),
    z - (row % 3) * 0.4,
    THOUGHTS[i].r * 0.5,
    0.85,
    o,
  );
}

/**
 * One moment, many meanings: the thoughts gather beside the reading they feed, on its outer
 * side. A reading being looked at on its own pulls its thoughts forward; the rest fall back.
 */
function meaningsLayout(i, ctx) {
  const group = i % 3;
  const reading = ctx.anchors[`reading-${group}`];
  if (!reading) {
    return edgeLayout(i, ctx, { o: 0.4 });
  }
  const k = Math.floor(i / 3);
  const focus = ctx.emphasis?.[group] ?? 0;
  const pull = Math.max(0, focus);
  const push = Math.max(0, -focus);
  const right = group === 1;
  // Groups 0 and 2 share the left side: they stagger the other way, half a line apart.
  const stagger = (k + (group === 2 ? 1 : 0)) % 2;
  const x = ctx.W * (right ? 0.9 - stagger * 0.045 : 0.1 + stagger * 0.045);
  return target(
    x,
    onScreen(reading.y, ctx) + (k - 2.5) * (ctx.narrow ? 26 : 36) + (group === 2 ? 18 : 0),
    -3 + pull * 0.8 - push * 2.4,
    THOUGHTS[i].r * 0.5 * (1 - pull),
    0.9,
    0.42 * (1 - push * 0.7) + pull * 0.5,
  );
}

/**
 * What do you actually know: the message settles as the one thing that's known, and the
 * thoughts, every one of them a guess, float on the assumptions' side, still possibilities.
 */
function factsLayout(i, ctx) {
  const assume = ctx.anchors['bin-assume'];
  if (!assume || ctx.stacked) {
    return edgeLayout(i, ctx, { o: 0.32 });
  }
  // Beyond the assumptions' column, in the open space on its side of the screen: one loose
  // column, one thought to a line, kept on screen as the chapter leaves.
  const order = FACT_ORDER.indexOf(i);
  const z = -3 - (order % 3) * 0.4;
  const s = 0.62;
  const half = (ctx.size(i)[0] * s * (CAMERA.z / (CAMERA.z - z))) / 2;
  const sway = [0, 18, 6, 24][order % 4];
  const x = assume.x + assume.w / 2 + CLEARANCE + 6 + half + sway;
  // No room beyond it on this screen: they wait at the edges instead.
  if (x + half > ctx.W - 12) {
    return edgeLayout(i, ctx, { o: 0.32 });
  }
  const line = 32;
  const column = (FACT_ORDER.length * line) / 2;
  const middle = clamp(assume.y, ctx.top + column + 10, ctx.H - column - 10);
  return target(
    x,
    middle + (order - (FACT_ORDER.length - 1) / 2) * line,
    z,
    THOUGHTS[i].r * 0.8,
    s,
    0.42,
  );
}

/** The order the thoughts line up in beside the assumptions: prominent ones in the middle. */
const FACT_ORDER = [8, 13, 5, 10, 4, 2, 0, 1, 3, 6, 11, 9, 7, 12, 15, 14];

/**
 * A session, in the phone: the thoughts gather loosely around the phone as the person starts
 * typing, then drain into it one by one as the session goes on (ctx.p across the band), so by
 * the card they have all gone in; the rest of the time they wait at the edges, far back.
 */
function sessionLayout(i, ctx) {
  const phone = ctx.anchors.phone;
  const waiting = edgeLayout(i, ctx, { o: 0.24, z: -5 });
  if (!phone || ctx.stacked) {
    return waiting;
  }
  const order = FACT_ORDER.indexOf(i);
  const side = order % 2 === 0 ? -1 : 1;
  const row = Math.floor(order / 2);
  const [w] = ctx.size(i);
  const s = 0.7;
  const x = phone.x + side * (phone.w / 2 + CLEARANCE + 24 + (w * s) / 2 + (row % 3) * 14);
  if (x - (w * s) / 2 < 8 || x + (w * s) / 2 > ctx.W - 8) {
    return waiting;
  }
  const beside = target(
    x,
    onScreen(phone.top + 40 + row * 46, ctx),
    -2.2 - (row % 3) * 0.3,
    THOUGHTS[i].r * 0.5,
    s,
    0.5,
  );
  // Each goes into the phone in turn over the first half of the band, where it's being typed.
  const [from, to] = ctx.story?.BANDS.session ?? [0.12, 0.4];
  const share = clamp(((ctx.p ?? from) - from) / ((to - from) * 0.55));
  const gone = clamp((share * FACT_ORDER.length - order) / 2);
  const into = target(phone.x, phone.y - phone.h * 0.1, -1, 0, 0.4, 0);
  return mix(beside, into, easeIn(gone));
}

/**
 * The Clarity Card: the thoughts gather beside it, each by the row it will become, and as
 * each row comes in, its thoughts go into the card with it.
 */
function cardLayout(i, ctx) {
  const card = ctx.anchors.card;
  if (!card) {
    return edgeLayout(i, ctx, { o: 0.26, z: -5 });
  }
  const row = ROW_OF[i];
  const side = ROW_SIDE[row];
  const [w, h] = ctx.size(i);
  const s = 0.82;
  const rowY = card.top + card.h * (0.17 + (row / 6) * 0.72);
  const mates = ROW_OF.map((r, j) => (r === row ? j : -1)).filter((j) => j >= 0);
  const k = mates.indexOf(i);
  const wait =
    side === 0
      ? target(card.x + (k === 0 ? -1 : 1) * card.w * 0.22, card.bottom + 18 + (h * s) / 2 + 6)
      : target(
          card.x + side * (card.w / 2 + CLEARANCE + 10 + (w * s) / 2 + k * 26),
          rowY + (k - (mates.length - 1) / 2) * (h * s + 10),
        );
  wait.z = -0.6 - k * 0.3;
  wait.r = THOUGHTS[i].r * 0.4;
  wait.s = s;
  wait.o = 0.9;
  const [from, to] = ctx.story?.CARD.rows[row] ?? [1, 1];
  const t = clamp(((ctx.p ?? 0) - from) / (to - from));
  if (t <= 0) {
    return wait;
  }
  const into = target(card.x + side * card.w * 0.18, rowY, -1, 0, 0.6, 0);
  return mix(wait, into, easeIn(t));
}

/**
 * Calm: a few thoughts left, in order, either side of the moment (above and below it on
 * phones, where there's no room beside it). The rest have gone.
 */
function calmLayout(i, ctx, anchor, above = null) {
  const index = RESOLVED_THOUGHTS.indexOf(i);
  const base = anchor ?? { x: ctx.W / 2, y: ctx.H / 2 };
  if (index < 0) {
    return target(base.x, base.y, -7, 0, 0.5, 0);
  }
  if (ctx.stacked) {
    // Under 1024px: three above the moment and three below, fitted to the band if there is one.
    const [u, y] = [
      [-0.08, -112],
      [-0.12, 62],
      [0.12, -160],
      [0.1, 104],
      [-0.1, -198],
      [0, 150],
    ][index];
    const band = ctx.anchors.band;
    const fit =
      above !== null
        ? clamp((above - 24) / 198, 0.5, 1)
        : band
          ? Math.min(1, (band.h / 2 - 18) / 210)
          : 1;
    return target(base.x + u * ctx.W, base.y + y * fit, -0.3, 0, 0.92, 0.9);
  }
  const column = index % 2 === 0 ? -1 : 1;
  const row = Math.floor(index / 2) - 1;
  return target(
    base.x + column * Math.min(ctx.W * 0.3, 400),
    base.y + row * 58,
    -0.3,
    0,
    0.92,
    0.9,
  );
}

function resolveLayout(i, ctx) {
  const moment = ctx.anchors['resolve-moment'];
  const block = ctx.anchors.resolve;
  return calmLayout(i, ctx, moment ?? block, moment && block ? moment.y - block.top : null);
}

/** A breath (the pause, and what the app is): the thoughts wait at the edges, far back and quiet. */
function breathLayout(i, ctx) {
  return edgeLayout(i, ctx, { o: 0.2, z: -5.5 });
}

const PAGE_LAYOUTS = [
  heroLayout,
  sessionLayout,
  meaningsLayout,
  factsLayout,
  cardLayout,
  breathLayout,
  resolveLayout,
];

/** Where the moment (the message) goes in each state. */
function momentLayout(state, ctx) {
  const a = ctx.anchors;
  const hero = a.moment ?? { x: ctx.W / 2, y: ctx.H / 2 };
  switch (state) {
    // Not in the hero: the message first appears in the session, already in the phone.
    case 0:
      return target(hero.x, hero.y, 0, 0, 1, 0);
    // The message goes into the phone, where the session is about it.
    case 1:
      return a.phone ? target(a.phone.x, a.phone.y, -0.5, 0, 0.8, 0) : target(hero.x, hero.y);
    case 2:
      return a.scenario ? target(a.scenario.x, a.scenario.y, 0, 0, 0.9, 0) : target(hero.x, hero.y);
    // In the next chapters the message becomes the chapter's own message, and the
    // thoughts' lines still lead to it.
    case 3:
      return a['fact-message']
        ? target(a['fact-message'].x, a['fact-message'].y, 0, 0, 0.8, 0)
        : target(hero.x, hero.y);
    case 4: {
      // The message comes back into the empty card as the thoughts gather, and the card's
      // outline forms around it; it gives way as the first row comes in.
      const first = ctx.story?.CARD.rows[0][0] ?? 0.71;
      const fade = 1 - clamp(((ctx.p ?? 0) - first) / 0.015);
      return a.card ? target(a.card.x, a.card.y, -0.3, 0, 0.86, fade) : target(hero.x, hero.y);
    }
    case 5:
      // Through the pause it rests, unseen, where it will come back: the final call to action.
      return a['resolve-moment']
        ? target(a['resolve-moment'].x, a['resolve-moment'].y, 0, 0, 0.92, 0)
        : target(hero.x, hero.y, 0, 0, 1, 0);
    default:
      return a['resolve-moment']
        ? target(a['resolve-moment'].x, a['resolve-moment'].y, 0, 0, 0.92, 1)
        : target(hero.x, hero.y);
  }
}

/**
 * The situation's own raw thoughts, only while the readings are on screen: in the open band
 * just under them, where they never sit behind a card. They change with the situation.
 */
function scenarioLayout(j, state, ctx) {
  const anchor = ctx.anchors.echo ?? ctx.anchors.scenario ?? { x: ctx.W / 2, y: ctx.H / 2 };
  const span = Math.min(ctx.W, 1040);
  const spots = ctx.narrow
    ? [
        [-0.16, -46],
        [0.14, 0],
        [-0.08, 46],
      ]
    : [
        [-0.32, -14],
        [0, 22],
        [0.32, -8],
      ];
  const [u, dy] = spots[j];
  return target(anchor.x + u * span, anchor.y + dy, -0.2, [-3, 3, -2][j], 1, state === 2 ? 1 : 0);
}

/** The gap between two boxes, 0 if they touch. */
function gapBetween(box, zone) {
  const dx = Math.max(zone.left - box.right, box.left - zone.right, 0);
  const dy = Math.max(zone.top - box.bottom, box.top - zone.bottom, 0);
  return Math.max(dx, dy);
}

/* ------------------------------------------------------------------------------------------ */
/* The engine                                                                                  */
/* ------------------------------------------------------------------------------------------ */

function createEngine(
  layer,
  {
    anchorsFor,
    avoidFor = () => [],
    zonesFor = null,
    layouts,
    timeline,
    fixed,
    story = null,
    speed = 1,
  },
) {
  const thoughts = [...layer.querySelectorAll('[data-thought]')];
  const moment = layer.querySelector('[data-moment]');
  const scenario = [...layer.querySelectorAll('[data-scenario-thought]')];
  const glow = layer.querySelector('[data-glow]');
  const motion = !reduceMotion.matches;
  // The opening starts on the first frame anyone can see, not when the page loads.
  let start = null;
  let paused = root.classList.contains('motion-paused');
  let pausedAt = 0;
  let frame = 0;
  let tick = 0;
  let activeAt = 0;
  let anchorCache = null;
  let anchorsAt = -1e9;
  let stack = null;
  let stackKey = '';
  let frames = 0;
  let gl = null;
  let pulse = { at: -10, strength: 0 };
  let focused = false;
  let inView = true;
  // How clear of the page's words each thought is: it fades out at once, and back gently.
  const clearOf = new Map();
  // How much each of the three readings is in focus: 1 looked at, -1 stepped back, 0 neither.
  const emphasis = [0, 0, 0];
  let emphasisTarget = [0, 0, 0];

  const ambient = THOUGHTS.map((_, i) => ({
    ax: 0.012 + (i % 5) * 0.006,
    ay: 0.014 + ((i * 3) % 5) * 0.006,
    az: 0.25 + (i % 3) * 0.2,
    tx: 9 + ((i * 7) % 9),
    ty: 11 + ((i * 5) % 8),
    tz: 13 + ((i * 3) % 7),
    phase: i * 1.7,
  }));

  /** Converts a layer point at depth z into world space, through the camera at rest. */
  const project = (point, camera, ctx) => {
    const f = ctx.H / 2 / Math.tan((CAMERA.fov * Math.PI) / 360);
    const restDepth = CAMERA.z - point.z;
    const wx = ((point.x - ctx.W / 2) * restDepth) / f;
    const wy = (-(point.y - ctx.H / 2) * restDepth) / f;
    const depth = camera.z - point.z;
    if (depth <= 0.5) {
      return null;
    }
    const scale = f / depth;
    return {
      x: ctx.W / 2 + (wx - camera.x) * scale,
      y: ctx.H / 2 - (wy - camera.y) * scale,
      size: (CAMERA.z / depth) * point.s,
      world: [wx, wy, point.z],
    };
  };

  // Each thought's own size, so it can be kept whole on screen and clear of the page.
  const sizes = new Map();
  const measure = () => {
    for (const element of [...thoughts, ...scenario, ...(moment ? [moment] : [])]) {
      sizes.set(element, [element.offsetWidth, element.offsetHeight]);
    }
  };
  measure();
  document.fonts?.ready.then(() => {
    measure();
    stackKey = '';
    anchorsAt = -1e9;
    wake();
  });

  /**
   * Keeps a thought whole on screen. Across, always. Up and down only where asked (the hero),
   * and measured against the page at the top, so as the hero scrolls away its thoughts go with
   * it instead of piling up under the navigation.
   */
  const keepInside = (element, screen, ctx, vertical) => {
    const [w, h] = sizes.get(element) ?? [0, 0];
    const halfW = (w * screen.size) / 2 + 12;
    const halfH = (h * screen.size) / 2 + 10;
    if (ctx.W > halfW * 2) {
      screen.x = clamp(screen.x, halfW, ctx.W - halfW);
    }
    if (vertical && ctx.H > halfH * 2) {
      const scrolled = fixed ? ctx.scrollY : 0;
      screen.y = clamp(screen.y + scrolled, halfH + ctx.top, ctx.H - halfH) - scrolled;
    }
  };

  /**
   * In the hero, a thought steps aside from the words it would cover: by the smallest move,
   * left, right, up or down, that clears them and keeps it on screen.
   */
  // Which way each thought last stepped, and how far it has stepped so far, so it keeps to one
  // side of the words instead of flicking between two, and glides when it must change.
  const asides = new Map();
  const stepAside = (element, screen, ctx, tilt = 0) => {
    const was = asides.get(element) ?? { dx: 0, dy: 0, way: -1 };
    const from = { x: screen.x, y: screen.y };
    let way = -1;
    // Measured as drawn, tilt and all, the same as what it keeps clear of.
    const [w, h] = sizes.get(element) ?? [0, 0];
    const angle = (Math.abs(tilt) * Math.PI) / 180;
    const halfW = ((w * Math.cos(angle) + h * Math.sin(angle)) * screen.size) / 2;
    const halfH = ((w * Math.sin(angle) + h * Math.cos(angle)) * screen.size) / 2;
    const scrolled = fixed ? ctx.scrollY : 0;
    const gx = CLEARANCE + 10;
    const gy = CLEARANCE + 8;
    const fits = (x, y) =>
      x - halfW >= 8 &&
      x + halfW <= ctx.W - 8 &&
      y - halfH + scrolled >= ctx.top &&
      y + halfH + scrolled <= ctx.H;
    for (let pass = 0; pass < 2; pass++) {
      for (const line of ctx.avoid) {
        const overlaps =
          screen.x + halfW > line.left - gx &&
          screen.x - halfW < line.right + gx &&
          screen.y + halfH > line.top - gy &&
          screen.y - halfH < line.bottom + gy;
        if (!overlaps) {
          continue;
        }
        let best = null;
        [
          [line.left - gx - halfW - screen.x, 0],
          [line.right + gx + halfW - screen.x, 0],
          [0, line.top - gy - halfH - screen.y],
          [0, line.bottom + gy + halfH - screen.y],
        ].forEach(([dx, dy], index) => {
          // Changing sides costs extra, so a drifting thought doesn't flick from one to the other.
          const cost = Math.abs(dx) + Math.abs(dy) + (was.way >= 0 && index !== was.way ? 90 : 0);
          if (fits(screen.x + dx, screen.y + dy) && (!best || cost < best[2])) {
            best = [dx, dy, cost, index];
          }
        });
        if (best) {
          screen.x += best[0];
          screen.y += best[1];
          if (way < 0) {
            way = best[3];
          }
        }
      }
    }
    // Eased towards where it needs to be; out of the way at once only when it first meets them.
    const dx = screen.x - from.x;
    const dy = screen.y - from.y;
    const k = was.way < 0 && way >= 0 ? 1 : ctx.ease;
    const next = {
      dx: lerp(was.dx, dx, k),
      dy: lerp(was.dy, dy, k),
      way: way >= 0 ? way : was.way,
    };
    asides.set(element, next);
    screen.x = from.x + next.dx;
    screen.y = from.y + next.dy;
  };

  /**
   * How far a thought on screen is from the nearest of the page's words, controls and cards,
   * as a light from 0 (touching) to 1 (clear). Thoughts are drawn behind the page anyway;
   * this keeps them from ever showing through it, too.
   */
  const clearance = (element, screen, zones, tilt = 0) => {
    if (!zones?.length || !screen) {
      return 1;
    }
    // The box it really covers on screen, tilted as it's drawn.
    const [w, h] = sizes.get(element) ?? [0, 0];
    const angle = (Math.abs(tilt) * Math.PI) / 180;
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    const halfW = ((w * cos + h * sin) * screen.size) / 2 + 2;
    const halfH = ((w * sin + h * cos) * screen.size) / 2 + 2;
    const box = {
      left: screen.x - halfW,
      right: screen.x + halfW,
      top: screen.y - halfH,
      bottom: screen.y + halfH,
    };
    let nearest = Infinity;
    for (const zone of zones) {
      if (zone.bottom < box.top - CLEARANCE || zone.top > box.bottom + CLEARANCE) {
        continue;
      }
      nearest = Math.min(nearest, gapBetween(box, zone));
      if (nearest === 0) {
        return 0;
      }
    }
    return smooth(0, CLEARANCE, nearest);
  };

  // Out at once; back in over about a fifth of a second, however fast frames come.
  let fadeIn = 0.2;
  const lightFor = (element, clear) => {
    const before = clearOf.get(element) ?? clear;
    const next = clear < before ? clear : lerp(before, clear, motion ? fadeIn : 1);
    clearOf.set(element, next);
    return next;
  };

  const sizeOf = (i) => {
    const [w, h] = sizes.get(thoughts[i]) ?? [0, 0];
    const factor = CAMERA.z / (CAMERA.z - STACK_DEPTH[THOUGHTS[i].tier]);
    return [w * factor, h * factor];
  };

  const write = (element, point, screen, opacity) => {
    if (!screen) {
      element.style.opacity = '0';
      return;
    }
    element.style.transform = `translate3d(${screen.x.toFixed(1)}px, ${screen.y.toFixed(1)}px, 0) translate(-50%, -50%) rotate(${point.r.toFixed(2)}deg) scale(${screen.size.toFixed(3)})`;
    element.style.opacity = opacity.toFixed(3);
  };

  const readAnchors = (now) => {
    const box = fixed
      ? { left: 0, top: 0, width: root.clientWidth, height: window.innerHeight }
      : layer.getBoundingClientRect();
    const anchors = {};
    for (const [name, element] of Object.entries(anchorsFor())) {
      anchors[name] = rectIn(element, box);
    }
    // The words to step around, in the layer's own coordinates.
    const avoid = avoidFor().map((line) => ({
      left: line.left - box.left,
      right: line.right - box.left,
      top: line.top - box.top,
      bottom: line.bottom - box.top,
    }));
    anchorCache = { box, anchors, avoid };
    anchorsAt = now;
  };

  let lastDrawn = 0;
  const render = (now) => {
    if (start === null) {
      start = now;
    }
    // Easing that depends on time, not on how many frames there were.
    const dt = lastDrawn ? clamp(now - lastDrawn, 0, 250) : 16;
    lastDrawn = now;
    fadeIn = 1 - Math.exp(-dt / 70);
    const ease = 1 - Math.exp(-dt / 160);
    // Where everything is only changes when the page scrolls or resizes; read it then, and
    // every half second in case something on the page grew. Held, nothing is read again.
    if (!anchorCache || (!paused && now - anchorsAt > 500)) {
      readAnchors(now);
    }
    const { box, anchors } = anchorCache;
    const p = story ? story.progress : null;
    const ctx = {
      W: box.width,
      H: box.height,
      narrow: !wideScreen.matches,
      stacked: !roomBeside.matches,
      anchors,
      emphasis,
      scrollY: anchorCache.scrollY ?? window.scrollY,
      avoid: anchorCache.avoid,
      // The fixed layer starts under the navigation bar; a band starts at its own top.
      top: fixed ? 72 : 0,
      p,
      story,
      size: (i) => sizes.get(thoughts[i]) ?? [0, 0],
      ease,
    };
    if (!paused) {
      anchorCache.scrollY = window.scrollY;
      ctx.scrollY = window.scrollY;
    }
    // Gone: how far the hero's moment has left the top of the screen (the homepage only).
    if (fixed && anchors.moment) {
      ctx.away = easeInOut(clamp((ctx.H * 0.18 - anchors.moment.y) / (ctx.H * 0.4)));
    }
    if (ctx.stacked) {
      const anchor = anchors.moment;
      const key = `${ctx.W}|${anchor ? Math.round(anchor.x) + ':' + Math.round(anchor.y) : ''}|${anchors.band?.h ?? ''}`;
      if (key !== stackKey) {
        stack = packStack(ctx, sizeOf);
        stackKey = key;
      }
      ctx.stack = stack;
    }
    let zones = zonesFor ? zonesFor(paused) : null;
    if (zones && !fixed) {
      const shift = (list) =>
        list.map((z) => ({
          left: z.left - box.left,
          right: z.right - box.left,
          top: z.top - box.top,
          bottom: z.bottom - box.top,
        }));
      zones = { all: shift(zones.all), fixed: shift(zones.fixed) };
    }
    for (let k = 0; k < 3; k++) {
      emphasis[k] = motion ? lerp(emphasis[k], emphasisTarget[k], 0.08) : emphasisTarget[k];
    }
    // The opening runs on `seconds`, `speed` times the clock; the drift keeps the real clock, so
    // a faster opening never makes the thoughts restless.
    const real = (now - start) / 1000;
    const seconds = motion ? real * speed : INTRO_SECONDS + 1;
    const sigma = timeline(seconds, ctx);
    // Stage 5 of the opening: the headline becomes the focus.
    if (fixed && motion && !focused && seconds > 7.9) {
      focused = true;
      root.classList.add('field-focus');
    }
    const state = Math.floor(sigma);
    const within = sigma - state;
    const next = Math.min(layouts.length - 1, state + 1);

    // The camera drifts during the opening, then rests on the centre line, a touch closer.
    const intro = clamp(seconds / INTRO_SECONDS);
    const camera = {
      x: lerp(0.3, 0, easeInOut(clamp((seconds - 2) / 6))),
      y: lerp(0.1, 0, easeInOut(clamp((seconds - 2) / 6))),
      z: lerp(CAMERA.z + 0.7, CAMERA.z, easeInOut(clamp((seconds - 1.5) / 6.5))),
    };
    const calm = [1, 0.75, 0.6, 0.5, 0.25, 0.3, 0.4][state] ?? 0.4;
    // Stage 5 of the opening: the field steps back to frame the headline, then breathes on.
    const frameHeadline =
      sigma < 0.5
        ? easeInOut(clamp((seconds - 7.8) / 0.9)) * (1 - clamp((seconds - 9.6) / 1.4))
        : 0;
    const kick = clamp(1 - (seconds - pulse.at) / 1.6) * pulse.strength;

    const links = [];
    const momentFrom = momentLayout(state, ctx);
    const momentTo = momentLayout(next, ctx);
    const momentTarget = mix(momentFrom, momentTo, easeInOut(within));
    if (state === 3 && layouts === PAGE_LAYOUTS) {
      // Into the card it comes early, straight to the card, so it's there as the thoughts gather.
      momentTarget.x = momentTo.x;
      momentTarget.y = momentTo.y;
      momentTarget.o = momentTo.o * clamp(within / 0.45);
    } else if (momentTo.o === 0 && momentFrom.o > 0) {
      // The message leaves early and arrives late, so it never drifts across a chapter's words.
      momentTarget.o = momentFrom.o * (1 - clamp(within / 0.3));
    } else if (momentFrom.o === 0 && momentTo.o > 0) {
      momentTarget.o = momentTo.o * clamp((within - 0.7) / 0.3);
    }
    const momentScreen = project(momentTarget, camera, ctx);
    const momentIn = motion ? easeOut(clamp((seconds - 0.2) / 0.9)) : 1;
    if (moment) {
      // At home (the hero, the empty card, the resolution) the message has its own space; on
      // the way between them it keeps clear of the page like the thoughts do.
      const home = within < 0.02 || (state === 3 && within > 0.3);
      const light = home
        ? 1
        : lightFor(moment, clearance(moment, momentScreen, zones?.fixed, momentTarget.r));
      write(moment, momentTarget, momentScreen, momentTarget.o * momentIn * light);
    }

    thoughts.forEach((element, i) => {
      // Each thought moves on its own schedule between states.
      const delay = (i % 5) * 0.06;
      const k = easeInOut(clamp((within - delay) / (1 - 0.24)));
      let point = mix(layouts[state](i, ctx), layouts[next](i, ctx), k);
      // Thoughts dim in flight, so they pass behind a chapter's words, not over them.
      let opacity = point.o * (1 - 0.72 * Math.sin(Math.PI * k));
      if (state === 0) {
        const { at, takes } = ENTRY[i];
        const e = motion ? clamp((seconds - at) / takes) : 1;
        const out = THOUGHTS[i];
        const dirX = Math.sign(out.u || 0.1);
        const from = target(
          point.x + dirX * ctx.W * (0.28 + (i % 3) * 0.08),
          point.y - Math.sign(out.v || 0.1) * ctx.H * 0.18,
          i % 2 === 0 ? point.z - 7 : point.z + 4.5,
          point.r * 3,
          point.s,
          0,
        );
        const settle = easeOut(e);
        point = mix(from, point, settle);
        // The clutter tightens around the moment, then loosens again to frame the headline.
        const anchor = ctx.anchors.moment ?? { x: ctx.W / 2, y: ctx.H / 2 };
        const tighten =
          easeInOut(clamp((seconds - 4.6) / 2)) * (1 - easeInOut(clamp((seconds - 7.6) / 1.6)));
        const pull = ctx.stacked ? 0.03 : 0.09;
        point.x = lerp(point.x, anchor.x, pull * tighten);
        point.y = lerp(point.y, anchor.y, pull * tighten);
        // Then, for a moment, the tentative readings ("Maybe…") come forward from the clutter.
        const readings = motion ? Math.sin(Math.PI * clamp((seconds - 6.1) / 1.9)) : 0;
        const reading = READINGS.includes(i);
        point.z += readings * (reading ? (ctx.stacked ? 0.35 : 1.1) : -0.5);
        point.z -= frameHeadline * 0.7;
        opacity =
          point.o * settle * (1 - frameHeadline * 0.25) * (reading ? 1 : 1 - readings * 0.35);
      }
      if (motion) {
        const a = ambient[i];
        const weight =
          calm *
          (state === 0 ? clamp((seconds - ENTRY[i].at) / 2) : 1) *
          (ctx.stacked && state === 0 ? 0.35 : 1);
        point.x += Math.sin(real * ((Math.PI * 2) / a.tx) + a.phase) * a.ax * ctx.W * 0.5 * weight;
        point.y +=
          Math.sin(real * ((Math.PI * 2) / a.ty) + a.phase * 1.3) * a.ay * ctx.H * 0.5 * weight;
        point.z += Math.sin(real * ((Math.PI * 2) / a.tz) + a.phase * 0.7) * a.az * weight;
        if (kick > 0) {
          point.x += Math.sin(i * 12.9898) * kick * 26;
          point.y += Math.cos(i * 78.233) * kick * 18;
        }
      }
      // Distance dims a thought a little; it never drops below legible for the prominent ones.
      const depthLight = clamp(1 + Math.min(0, point.z) * 0.11, 0.45, 1);
      const screen = project(point, camera, ctx);
      if (screen) {
        // On screen first, then clear of the words, then on screen again (the step aside is
        // measured where it will really be drawn, so the screen's edge can't push it back).
        const vertical = !fixed || (sigma < 0.35 && !ctx.away);
        keepInside(element, screen, ctx, vertical);
        if (state === 0 && ctx.avoid.length) {
          stepAside(element, screen, ctx, point.r);
          keepInside(element, screen, ctx, vertical);
        }
      }
      const light = zones ? lightFor(element, clearance(element, screen, zones.all, point.r)) : 1;
      write(element, point, screen, opacity * depthLight * light);
      if (screen && momentScreen && opacity * light > 0.05) {
        links.push({
          from: screen.world,
          to: momentScreen.world,
          alpha: opacity * light * (state === 0 ? 0.22 : 0.12),
        });
      }
    });

    scenario.forEach((element, j) => {
      const point = mix(
        scenarioLayout(j, state, ctx),
        scenarioLayout(j, next, ctx),
        easeInOut(within),
      );
      if (motion) {
        point.x += Math.sin(real * 0.6 + j * 2) * 8;
        point.y += Math.cos(real * 0.5 + j) * 6;
      }
      const screen = project(point, camera, ctx);
      if (screen) {
        keepInside(element, screen, ctx, false);
      }
      const light = zones ? lightFor(element, clearance(element, screen, zones.all, point.r)) : 1;
      write(element, point, screen, point.o * light);
    });

    // The light in the scene follows the story.
    if (glow && fixed) {
      const lit = momentScreen ?? { x: ctx.W / 2, y: ctx.H / 2 };
      glow.style.setProperty('--gx', `${lit.x.toFixed(0)}px`);
      glow.style.setProperty('--gy', `${lit.y.toFixed(0)}px`);
      glow.style.setProperty('--ga', String([0.9, 0.7, 0.6, 0.55, 0.85, 0.45, 0.75][state] ?? 0.7));
    }

    frames += 1;
    layer.dataset.state = sigma.toFixed(2);
    layer.dataset.intro = intro.toFixed(2);
    layer.dataset.frames = String(frames);
    if (p !== null) {
      layer.dataset.progress = p.toFixed(3);
    }
    gl?.render({ camera, ctx, links, seconds, state: sigma });
  };

  const step = (now) => {
    frame = 0;
    if (start === null) {
      start = now;
    }
    // Once the opening is over and nothing is changing, every other frame is plenty for drift.
    const settled =
      motion && now - activeAt > 1200 && ((now - start) / 1000) * speed > INTRO_SECONDS + 1.5;
    tick += 1;
    if (!(settled && tick % 2 === 1)) {
      render(now);
    }
    if (motion && !paused && inView && !document.hidden) {
      frame = requestAnimationFrame(step);
    }
  };

  const wake = () => {
    if (!frame && !paused && inView && !document.hidden) {
      frame = requestAnimationFrame(step);
    }
  };

  /** Something changed (a scroll, a resize, a choice): read the page again, at full rate. */
  const poke = () => {
    activeAt = performance.now();
    anchorsAt = -1e9;
    wake();
  };

  return {
    wake: poke,
    measure() {
      measure();
      stackKey = '';
      poke();
    },
    /** Draws one frame where everything is now, even while held (a new screen density). */
    redraw() {
      if (paused) {
        render(pausedAt);
      } else {
        poke();
      }
    },
    attachGL(renderer) {
      gl = renderer;
      if (!renderer) {
        return;
      }
      poke();
    },
    pulse(strength = 1) {
      // Held, the clock stands where it stopped, so the stir starts from there.
      const now = paused ? pausedAt : performance.now();
      pulse = { at: (now - (start ?? now)) / 1000, strength };
      poke();
    },
    /** Holds every thought where it is, or lets them move on from there. */
    pause(hold) {
      if (hold === paused) {
        return;
      }
      paused = hold;
      if (hold) {
        // Held at the last frame drawn, so drawing again while held shows exactly that frame.
        pausedAt = lastDrawn || performance.now();
        if (frame) {
          cancelAnimationFrame(frame);
          frame = 0;
        }
      } else {
        if (start !== null) {
          start += performance.now() - pausedAt;
        }
        poke();
      }
    },
    focus(index) {
      emphasisTarget = [0, 1, 2].map((k) => (index < 0 ? 0 : k === index ? 1 : -1));
      poke();
    },
    show(visible) {
      inView = visible;
      if (visible) {
        poke();
      } else if (frame) {
        cancelAnimationFrame(frame);
        frame = 0;
      }
    },
  };
}

/* ------------------------------------------------------------------------------------------ */
/* The homepage field                                                                          */
/* ------------------------------------------------------------------------------------------ */

/**
 * The field's state at a point in the story: each band moves it on to its own state over the
 * band's first stretch, then holds it there while that chapter is read.
 */
export function stateAt(p) {
  const ramp = (a, b) => easeInOut(clamp((p - a) / (b - a)));
  if (p < 0.12) {
    return 0;
  }
  if (p < 0.4) {
    return ramp(0.12, 0.19);
  }
  if (p < 0.52) {
    return 1 + ramp(0.4, 0.46);
  }
  if (p < 0.64) {
    return 2 + ramp(0.52, 0.58);
  }
  if (p < 0.85) {
    return 3 + ramp(0.64, 0.69);
  }
  if (p < 0.92) {
    return 4 + ramp(0.855, 0.89);
  }
  return 5 + ramp(0.92, 0.975);
}

/* What the thoughts keep clear of: the page's words, controls and cards, and the navigation. */
const ZONE_BOXES =
  'a, button, input, [role="tab"], .reading, .pstage__message, .pstage__next, .tile, .bin, .phone-msg, .fact-demo__choose, .clarity-card, .timer__dial, .plan, .sv, .process__n, .call__screen, .call-card, .phone';
const ZONE_TEXT = 'h1, h2, h3, h4, p, dt, dd, .label, .statements strong, .statements__n';
const ZONE_SKIP =
  '.field, .hero__moment, .resolve__moment, .perspective__echo, .pstage__anchor, .visually-hidden, [hidden]';

function mountPage(layer, story) {
  const anchorElements = {};
  document.querySelectorAll('[data-anchor]').forEach((element) => {
    anchorElements[element.dataset.anchor] = element;
  });
  document.querySelectorAll('[data-process-step]').forEach((element) => {
    anchorElements[`stage-${element.dataset.processStep}`] = element;
  });

  if (reduceMotion.matches) {
    layer.classList.add('field--still');
  }

  // The hero's words, line by line, for the thoughts to step around. They only move when the
  // page scrolls or resizes, so they're measured against the page and offset by the scroll.
  let lines = null;
  const measureLines = () => {
    lines = [...document.querySelectorAll('[data-avoid]')].flatMap((element) => {
      const range = document.createRange();
      range.selectNodeContents(element);
      const boxes =
        element.dataset.avoid === 'boxes'
          ? [...element.children].map((child) => child.getBoundingClientRect())
          : [...range.getClientRects()];
      return boxes
        .filter((box) => box.width > 0)
        .map((box) => ({
          left: box.left,
          right: box.right,
          top: box.top + window.scrollY,
          bottom: box.bottom + window.scrollY,
        }));
    });
  };
  const avoidFor = () => {
    if (!lines) {
      measureLines();
    }
    const y = window.scrollY;
    return lines.map((line) => ({ ...line, top: line.top - y, bottom: line.bottom - y }));
  };

  /*
   * Everything the thoughts keep clear of, measured against the page (sorted by where it
   * starts, so each frame only looks at what's on screen). The Clarity Card is held on screen
   * while it assembles, and the phone while its session plays, so they, and anything inside
   * them, are measured live instead.
   */
  const main = document.querySelector('main');
  const nav = document.querySelector('[data-nav]');
  let zones = null;
  let live = [];
  const zoneRects = (element) => {
    if (element.matches(ZONE_TEXT) && !element.matches(ZONE_BOXES)) {
      const range = document.createRange();
      range.selectNodeContents(element);
      return [...range.getClientRects()];
    }
    return [element.getBoundingClientRect()];
  };
  const measureZones = () => {
    const pin = main.querySelector('[data-story-pin]');
    // The phone is held on screen too while its session plays: it's measured live as well.
    const phone = main.querySelector('[data-session] .phone');
    const scope = '.footer, main';
    const boxes = [...document.querySelectorAll(`:is(${scope}) :is(${ZONE_BOXES})`)];
    const texts = [...document.querySelectorAll(`:is(${scope}) :is(${ZONE_TEXT})`)].filter(
      (element) => !element.closest(ZONE_BOXES),
    );
    const y = window.scrollY;
    const found = [];
    live = [];
    for (const element of [...boxes, ...texts]) {
      if (element.closest(ZONE_SKIP) || !element.getClientRects().length) {
        continue;
      }
      if (pin && pin.contains(element)) {
        if (element.matches('.clarity-card')) {
          live.push(element);
        }
        continue;
      }
      if (phone && phone.contains(element)) {
        if (element === phone) {
          live.push(element);
        }
        continue;
      }
      for (const rect of zoneRects(element)) {
        if (rect.width > 0 && rect.height > 0) {
          found.push({
            left: rect.left,
            right: rect.right,
            top: rect.top + y,
            bottom: rect.bottom + y,
          });
        }
      }
    }
    zones = found.sort((a, b) => a.top - b.top);
    // The card's rows fly in from beside it, where its thoughts wait: a thought gives way to
    // its row the moment the row can be seen.
    if (pin) {
      live.push(...pin.querySelectorAll('[data-card-row]'));
    }
  };
  const zonesFor = (held) => {
    if (!zones) {
      measureZones();
    }
    const y = held ? (zonesFor.heldAt ?? window.scrollY) : window.scrollY;
    if (!held) {
      zonesFor.heldAt = y;
    }
    const top = y - 80;
    const bottom = y + window.innerHeight + 80;
    const visible = [];
    for (const zone of zones) {
      if (zone.top > bottom) {
        break;
      }
      if (zone.bottom >= top) {
        visible.push({ ...zone, top: zone.top - y, bottom: zone.bottom - y });
      }
    }
    if (nav) {
      const bar = nav.getBoundingClientRect();
      visible.push({ left: 0, right: window.innerWidth, top: -100, bottom: bar.bottom });
    }
    const fixedOnly = [...visible];
    for (const element of live) {
      if (element.classList.contains('is-waiting')) {
        continue;
      }
      const shown = element.style.opacity;
      if (shown !== '' && Number(shown) < 0.03) {
        continue;
      }
      const rect = element.getBoundingClientRect();
      if (rect.width > 0 && rect.bottom > 0 && rect.top < window.innerHeight) {
        visible.push({ left: rect.left, right: rect.right, top: rect.top, bottom: rect.bottom });
      }
    }
    return { all: visible, fixed: fixedOnly };
  };
  // Each delay has its own timer, so a later look never cancels an earlier one.
  const pending = new Map();
  const measureSoon = (delay = 150) => {
    clearTimeout(pending.get(delay));
    pending.set(
      delay,
      setTimeout(() => {
        pending.delete(delay);
        zones = null;
        lines = null;
        engine.wake();
      }, delay),
    );
  };

  const engine = createEngine(layer, {
    anchorsFor: () => anchorElements,
    avoidFor,
    zonesFor,
    layouts: PAGE_LAYOUTS,
    timeline: () => (reduceMotion.matches ? 0 : stateAt(story.progress)),
    fixed: !reduceMotion.matches,
    story,
  });

  // The story moves the field; the scroll only tells it to look again.
  story.subscribe(() => engine.wake());
  story.onRefresh(() => remeasureAll());
  window.addEventListener('scroll', () => engine.wake(), { passive: true });
  // Held, nothing is measured again until it's let go, so nothing it holds can shift.
  let stale = false;
  const remeasureAll = () => {
    if (root.classList.contains('motion-paused')) {
      stale = true;
      return;
    }
    lines = null;
    zones = null;
    engine.measure();
  };
  window.addEventListener('resize', remeasureAll);
  window.addEventListener('nobodygetsme:motion', (event) => {
    if (!event.detail?.paused && stale) {
      stale = false;
      remeasureAll();
    }
  });
  document.fonts?.ready.then(() => measureSoon(0));
  document.addEventListener('visibilitychange', () => engine.wake());
  // A demo that changes shape (a thought placed, a reading chosen) moves what's kept clear.
  main.addEventListener('click', () => {
    measureSoon(150);
    measureSoon(1000);
  });
  window.addEventListener('hashchange', () => measureSoon(0));
  // Statements rise into place as the story reaches them; what's kept clear is measured again
  // once they've settled.
  let risen = -1;
  story.subscribe((p) => {
    const reached = Object.entries(story.marks ?? {}).filter(
      ([name, mark]) => name.startsWith('statement-') && p >= mark.at,
    ).length;
    if (reached !== risen) {
      risen = reached;
      measureSoon(900);
    }
  });
  layer.classList.add('is-live');
  root.classList.add('field-live');

  // The perspective selector changes the scenario's raw thoughts, with a stir in the field.
  window.addEventListener('nobodygetsme:scenario', (event) => {
    const thoughts = SCENARIO_THOUGHTS[event.detail?.id];
    if (!thoughts) {
      return;
    }
    engine.pulse(1);
    layer.querySelectorAll('[data-scenario-thought]').forEach((element, j) => {
      element.classList.add('is-changing');
      setTimeout(
        () => {
          element.textContent = thoughts[j];
          element.classList.remove('is-changing');
          engine.measure();
        },
        reduceMotion.matches ? 0 : 260 + j * 90,
      );
    });
    measureSoon(1400);
  });

  // Looking at one reading on its own: its thoughts come forward.
  window.addEventListener('nobodygetsme:focus', (event) => {
    engine.focus(Number(event.detail?.index ?? -1));
  });
  window.addEventListener('nobodygetsme:scenario', () => engine.focus(-1));

  // Held by the pause control, the field stops where it is and scrolls away with the page,
  // so nothing it holds ends up over what you scroll to. It comes back as you left it.
  const hold = (paused) => {
    if (reduceMotion.matches) {
      return;
    }
    if (paused) {
      layer.style.position = 'absolute';
      layer.style.top = `${-main.getBoundingClientRect().top}px`;
      layer.style.height = `${window.innerHeight}px`;
    } else {
      layer.style.removeProperty('position');
      layer.style.removeProperty('top');
      layer.style.removeProperty('height');
    }
  };
  if (root.classList.contains('motion-paused')) {
    hold(true);
  }
  window.addEventListener('nobodygetsme:motion', (event) => hold(Boolean(event.detail?.paused)));

  // Larger screens: particles and connection lines, in WebGL, through the same camera. Its
  // shaders are compiled before the first frame draws them, and it comes and goes as the
  // window crosses 768px.
  let renderer = null;
  let loading = false;
  const canvas = layer.querySelector('[data-field-gl]');
  const startGL = () => {
    if (!wideScreen.matches || reduceMotion.matches || !('WebGL2RenderingContext' in window)) {
      return;
    }
    if (renderer) {
      layer.classList.add('has-gl');
      engine.attachGL(renderer);
      return;
    }
    if (loading) {
      return;
    }
    loading = true;
    import('./field-gl.js')
      .then(async ({ createFieldGL }) => {
        renderer = createFieldGL(canvas);
        if (!renderer) {
          return;
        }
        await renderer.warm();
        if (wideScreen.matches) {
          layer.classList.add('has-gl');
          engine.attachGL(renderer);
        }
      })
      .catch(() => {});
  };
  wideScreen.addEventListener('change', (query) => {
    if (query.matches) {
      startGL();
    } else {
      layer.classList.remove('has-gl');
      engine.attachGL(null);
    }
  });
  startGL();

  // A new screen density (another monitor, a zoom): the particles are drawn again, sharp, at
  // once, from where the story already is. Nothing restarts. Moving, every frame checks it;
  // held, the change is caught by the media query, a resize, or a quiet check each second.
  let density = window.devicePixelRatio;
  const checkDensity = () => {
    if (window.devicePixelRatio !== density) {
      density = window.devicePixelRatio;
      engine.redraw();
      watchDensity();
    }
  };
  let query = null;
  const watchDensity = () => {
    query?.removeEventListener('change', checkDensity);
    query = window.matchMedia(`(resolution: ${density}dppx)`);
    query.addEventListener('change', checkDensity);
  };
  watchDensity();
  window.addEventListener('resize', checkDensity);
  let heldCheck = 0;
  window.addEventListener('nobodygetsme:motion', (event) => {
    clearInterval(heldCheck);
    if (event.detail?.paused) {
      heldCheck = setInterval(checkDensity, 1000);
    }
  });

  engine.wake();
  return engine;
}

/* ------------------------------------------------------------------------------------------ */
/* A hero field on the other pages: clutter that turns to clarity, on its own clock            */
/* ------------------------------------------------------------------------------------------ */

function mountHero(layer) {
  const slot = layer.querySelector('[data-hero-moment]') ?? layer;
  const calmAt = Number(layer.dataset.calmAt) || 6.5;
  // With reduced motion a closing field is simply calm, and a hero field its still clutter.
  const timeline = (seconds) =>
    reduceMotion.matches ? (calmAt < 1 ? 1 : 0) : clamp((seconds - calmAt) / 2.6);
  const calm = (i, ctx) => calmLayout(i, ctx, ctx.anchors.moment);
  const engine = createEngine(layer, {
    anchorsFor: () => ({ moment: slot, band: layer }),
    layouts: [heroLayout, calm],
    timeline,
    fixed: false,
    // The pages' heroes play their opening at twice the pace: the clutter, then the calm, in
    // about five seconds.
    speed: 2,
  });
  layer.classList.add('is-live');
  window.addEventListener('resize', () => engine.measure());
  document.addEventListener('visibilitychange', () => engine.wake());
  // Off screen, it stops.
  const seen = new IntersectionObserver(([entry]) => engine.show(entry.isIntersecting));
  seen.observe(layer);
  engine.wake();
  return engine;
}

const engines = [];
document.querySelectorAll('[data-field="hero"]').forEach((layer) => engines.push(mountHero(layer)));

// The homepage's field waits for the story (story.js), which may load after this module.
const pageLayer = document.querySelector('[data-field="page"]');
if (pageLayer) {
  const begin = () => {
    if (window.nobodyGetsMeStory && !pageLayer.dataset.mounted) {
      pageLayer.dataset.mounted = 'true';
      engines.push(mountPage(pageLayer, window.nobodyGetsMeStory));
    }
  };
  begin();
  if (!pageLayer.dataset.mounted) {
    window.addEventListener('nobodygetsme:story', begin, { once: true });
  }
}

// The pause control (site.js) holds every moving thought, and lets them go again.
window.addEventListener('nobodygetsme:motion', (event) => {
  for (const engine of engines) {
    engine.pause(Boolean(event.detail?.paused));
  }
});

export { MOMENT };

/*
 * The homepage's dithered collage (pages/home.mjs, styles/zine.css):
 *
 * - Dithered backgrounds: soft blobs of colour, stippled through an 8×8 Bayer matrix onto
 *   low-resolution canvases, drawn once (and again on resize). They never move.
 * - The lotus: pixel art, drawn every time the hero's scroll moves it. Each petal is shaded in
 *   grey on a scratch canvas, then dithered into a short palette (pink, teal, butter) and outlined
 *   in ink. It waits under the hero's brain, and has opened a little by the end of the hero.
 * - The hero's brain (brain-pieces.js, or the drawn one without WebGL 2): one runway of scroll
 *   turns it to face you, takes it across the screen, breaks it up, and brings it together again
 *   over the lotus, once round, while the hero's words change with it.
 * - The brain: once you scroll past the hero it jumps into the page, grows its comic eyes, hands
 *   and legs, and hops to each zone's spot as the zone's top passes the middle of the screen.
 *   It's one absolutely placed element in the page, so between hops it scrolls with what it's
 *   standing on. Scrolling back takes it back, the same way.
 * - The call: a looping picture of a call, drawn at ten frames a second like a GIF, only while
 *   it's on screen, the tab is open and motion isn't held.
 *
 * The pause control (site.js) holds all of it where it is. With reduced motion nothing moves:
 * the lotus is open, the brain stands above it, and a still brain stands at every spot instead.
 */
(() => {
  const hero = document.querySelector('[data-zhero]');
  if (!hero) {
    return;
  }
  const root = document.documentElement;
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  let still = reduceMotion.matches;
  root.classList.toggle('zine-still', still);
  const held = () => root.classList.contains('motion-paused');

  const clamp = (value, min = 0, max = 1) => Math.min(max, Math.max(min, value));
  const lerp = (a, b, t) => a + (b - a) * t;
  const smooth = (from, to, value) => {
    const t = clamp((value - from) / (to - from));
    return t * t * (3 - 2 * t);
  };
  const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
  const easeOut = (t) => 1 - (1 - t) ** 3;
  const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

  // Ordered dithering thresholds, each in (0, 1).
  const BAYER4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16);
  const BAYER8 = (() => {
    const m = [];
    for (let y = 0; y < 8; y++) {
      for (let x = 0; x < 8; x++) {
        let v = 0;
        for (let bit = 0, xx = x, yy = y; bit < 3; bit++, xx >>= 1, yy >>= 1) {
          v = (v << 2) | (((xx & 1) ^ (yy & 1)) << 1) | (yy & 1);
        }
        m.push((v + 0.5) / 64);
      }
    }
    return m;
  })();

  /* ---------- Dithered backgrounds ---------- */

  // x, y: where, as a share of the canvas; r: radius, as a share of its shorter side, stretched
  // by sx and sy; k: how dense at the centre; core: a second colour where it's densest.
  const FIELDS = {
    hero: [
      { x: 0.72, y: 0.46, r: 0.62, k: 0.7, color: '#2c1f38', core: '#3b2448' },
      { x: 0.04, y: 0.1, r: 0.4, k: 0.55, color: '#1d3234' },
      { x: 0.3, y: 1, r: 0.6, sx: 2, sy: 0.5, k: 0.6, color: '#1d3234' },
    ],
    call: [
      { x: 0.24, y: 0.5, r: 0.5, k: 0.85, color: '#cdebe4', core: '#9fd3c7' },
      { x: 0.92, y: 0.12, r: 0.28, k: 0.6, color: '#f8ebc0' },
    ],
    familiar: [
      { x: 0.88, y: 0.2, r: 0.4, sy: 1.6, k: 0.8, color: '#f8ebc0', core: '#f8d66d' },
      { x: 0.08, y: 0.5, r: 0.38, sy: 1.8, k: 0.75, color: '#dcd5f5' },
      { x: 0.9, y: 0.8, r: 0.34, sy: 1.4, k: 0.7, color: '#ffc2da' },
    ],
    start: [
      { x: 0.2, y: 0.7, r: 0.42, k: 0.75, color: '#ffc2da', core: '#ff8fbd' },
      { x: 0.84, y: 0.36, r: 0.36, k: 0.65, color: '#cdebe4' },
    ],
  };
  const CELL = 3;
  const fields = [...document.querySelectorAll('canvas[data-dither]')].map((canvas) => ({
    canvas,
    blobs: (FIELDS[canvas.dataset.dither] ?? []).map((blob) => ({
      ...blob,
      rgb: rgb(blob.color),
      coreRgb: blob.core ? rgb(blob.core) : null,
    })),
    size: '',
  }));

  function paintField(field) {
    const { canvas, blobs } = field;
    const box = canvas.getBoundingClientRect();
    const w = Math.max(1, Math.ceil(box.width / CELL));
    const h = Math.max(1, Math.ceil(box.height / CELL));
    if (`${w}x${h}` === field.size) {
      return;
    }
    field.size = `${w}x${h}`;
    canvas.width = w;
    canvas.height = h;
    const context = canvas.getContext('2d');
    const image = context.createImageData(w, h);
    const data = image.data;
    const side = Math.min(w, h);
    // Every blob thins out to nothing at the canvas's top and bottom, so no section ends in a line.
    const fade = Math.max(1, h * 0.14);
    for (let y = 0; y < h; y++) {
      const edge = smooth(0, 1, Math.min(y, h - 1 - y) / fade);
      for (let x = 0; x < w; x++) {
        let best = null;
        let value = 0;
        for (const blob of blobs) {
          const dx = (x - blob.x * w) / (blob.r * side * (blob.sx ?? 1));
          const dy = (y - blob.y * h) / (blob.r * side * (blob.sy ?? 1));
          const d = Math.sqrt(dx * dx + dy * dy);
          const v = d < 1 ? blob.k * (1 - d) ** 1.35 * edge : 0;
          if (v > value) {
            value = v;
            best = blob;
          }
        }
        const threshold = BAYER8[(x & 7) + ((y & 7) << 3)];
        if (!best || value <= threshold) {
          continue;
        }
        const color = best.coreRgb && (value - 0.5) * 2 > threshold ? best.coreRgb : best.rgb;
        const i = (y * w + x) * 4;
        data[i] = color[0];
        data[i + 1] = color[1];
        data[i + 2] = color[2];
        data[i + 3] = 255;
      }
    }
    context.putImageData(image, 0, 0);
  }

  /* ---------- The lotus ---------- */

  const ART = 128;
  const BASE = [64, 106]; // where every petal grows from
  const art = hero.querySelector('[data-lotus-art]');
  const lotusBox = hero.querySelector('[data-lotus]');
  const backCanvas = hero.querySelector('[data-lotus-back]');
  const frontCanvas = hero.querySelector('[data-lotus-front]');
  const heroBrain = hero.querySelector('[data-hero-brain]');
  const heroBrainSvg = heroBrain.querySelector('svg');
  for (const canvas of [backCanvas, frontCanvas]) {
    canvas.width = ART;
    canvas.height = ART;
  }
  const backContext = backCanvas.getContext('2d');
  const frontContext = frontCanvas.getContext('2d');
  const scratch = document.createElement('canvas');
  scratch.width = ART;
  scratch.height = ART;
  const ink = scratch.getContext('2d', { willReadFrequently: true });

  const RAMPS = {
    pink: ['#7a1d48', '#c2306f', '#ec5c97', '#ff8fbd', '#ffc2da', '#fff0f5'].map(rgb),
    pad: ['#123f43', '#2f6b6f', '#4c9296', '#8fc7bc', '#cdebe4'].map(rgb),
    glow: ['#f2b84b', '#f8d66d', '#f8ebc0', '#fffaf0'].map(rgb),
  };
  const OUTLINE = rgb('#2b1620');
  const grey = (t) => {
    const v = Math.round(clamp(t) * 255);
    return `rgb(${v},${v},${v})`;
  };

  /** Dithers what's on the scratch canvas into `out`, in `ramp`. A glow dithers its coverage too. */
  function dither(out, ramp, glow = false) {
    const pixels = ink.getImageData(0, 0, ART, ART).data;
    const top = ramp.length - 1;
    for (let p = 0, i = 0; p < ART * ART; p++, i += 4) {
      const alpha = pixels[i + 3];
      if (!alpha) {
        continue;
      }
      const threshold = BAYER4[(p & 3) + (((p >> 7) & 3) << 2)];
      if (glow ? alpha / 255 <= threshold : alpha < 128) {
        continue;
      }
      const color = ramp[clamp(Math.floor((pixels[i] / 255) * top + threshold), 0, top)];
      out[i] = color[0];
      out[i + 1] = color[1];
      out[i + 2] = color[2];
      out[i + 3] = 255;
    }
  }

  /** An ink line around everything a layer has drawn, where it meets the empty page. */
  function outline(out) {
    const alpha = new Uint8Array(ART * ART);
    for (let p = 0; p < ART * ART; p++) {
      alpha[p] = out[p * 4 + 3];
    }
    const empty = (x, y) => x < 0 || y < 0 || x >= ART || y >= ART || !alpha[y * ART + x];
    for (let y = 0; y < ART; y++) {
      for (let x = 0; x < ART; x++) {
        if (
          alpha[y * ART + x] &&
          (empty(x - 1, y) || empty(x + 1, y) || empty(x, y - 1) || empty(x, y + 1))
        ) {
          const i = (y * ART + x) * 4;
          out[i] = OUTLINE[0];
          out[i + 1] = OUTLINE[1];
          out[i + 2] = OUTLINE[2];
        }
      }
    }
  }

  function petalPath(length, width) {
    ink.beginPath();
    ink.moveTo(0, 0);
    ink.bezierCurveTo(width * 0.95, -length * 0.24, width * 0.72, -length * 0.76, 0, -length);
    ink.bezierCurveTo(-width * 0.72, -length * 0.76, -width * 0.95, -length * 0.24, 0, 0);
  }

  function petal(out, { angle, length, width, from, to }) {
    ink.clearRect(0, 0, ART, ART);
    ink.save();
    ink.translate(BASE[0], BASE[1]);
    ink.rotate((angle * Math.PI) / 180);
    const shade = ink.createLinearGradient(0, 0, 0, -length);
    shade.addColorStop(0, grey(from));
    shade.addColorStop(1, grey(to));
    petalPath(length, width);
    ink.fillStyle = shade;
    ink.fill();
    ink.beginPath();
    ink.moveTo(0, -3);
    ink.lineTo(0, -length * 0.7);
    ink.strokeStyle = grey(to * 0.8 + 0.12);
    ink.lineWidth = 1;
    ink.stroke();
    petalPath(length, width);
    ink.strokeStyle = grey(0.02);
    ink.lineWidth = 1.1;
    ink.stroke();
    ink.restore();
    dither(out, RAMPS.pink);
  }

  /** Draws the lotus, `open` from 0 (a bud, just parting) to 1 (a little open). */
  function drawLotus(open) {
    const back = new ImageData(ART, ART);
    const front = new ImageData(ART, ART);
    const o = easeOut(open);

    // The pad, with its notch, and a ripple or two on the water.
    ink.clearRect(0, 0, ART, ART);
    const pad = ink.createLinearGradient(0, 100, 0, 124);
    pad.addColorStop(0, grey(0.8));
    pad.addColorStop(1, grey(0.18));
    ink.fillStyle = pad;
    ink.beginPath();
    ink.ellipse(64, 112, 54, 11, 0, 0, Math.PI * 2);
    ink.fill();
    ink.globalCompositeOperation = 'destination-out';
    ink.beginPath();
    ink.moveTo(64, 112);
    ink.lineTo(124, 104);
    ink.lineTo(124, 118);
    ink.closePath();
    ink.fill();
    ink.globalCompositeOperation = 'source-over';
    ink.strokeStyle = grey(0.62);
    ink.lineWidth = 1;
    ink.setLineDash([5, 4]);
    ink.beginPath();
    ink.ellipse(64, 114, 62, 13.5, 0, 0.15, Math.PI - 0.15);
    ink.stroke();
    ink.setLineDash([]);
    dither(back.data, RAMPS.pad);

    // The light inside, growing as it opens. It's laid behind everything else once the outlines
    // are drawn, so its loose dots never get one.
    const light = new ImageData(ART, ART);
    ink.clearRect(0, 0, ART, ART);
    const glow = ink.createRadialGradient(64, 84, 0, 64, 84, 18 + 22 * o);
    glow.addColorStop(0, 'rgba(255,255,255,1)');
    glow.addColorStop(0.5, 'rgba(160,160,160,0.75)');
    glow.addColorStop(1, 'rgba(60,60,60,0)');
    ink.fillStyle = glow;
    ink.fillRect(0, 0, ART, ART);
    dither(light.data, RAMPS.glow, true);

    // The back petals, then the outer ones either side.
    for (const spec of [
      { angle: lerp(-14, -30, o), length: 50, width: 17, from: 0.1, to: 0.6 },
      { angle: lerp(14, 30, o), length: 50, width: 17, from: 0.1, to: 0.6 },
      { angle: 0, length: 54, width: 18, from: 0.14, to: 0.68 },
      { angle: lerp(-48, -72, o), length: 44, width: 18, from: 0.2, to: 0.82 },
      { angle: lerp(48, 72, o), length: 44, width: 18, from: 0.2, to: 0.82 },
    ]) {
      petal(back.data, spec);
    }
    outline(back.data);
    for (let i = 3; i < light.data.length; i += 4) {
      if (light.data[i] && !back.data[i]) {
        back.data.set(light.data.subarray(i - 3, i + 1), i - 3);
      }
    }

    // The front petals: they tilt towards you as it opens, so they look shorter.
    for (const spec of [
      { angle: lerp(-22, -40, o), length: lerp(42, 37, o), width: 19, from: 0.32, to: 0.95 },
      { angle: lerp(22, 40, o), length: lerp(42, 37, o), width: 19, from: 0.32, to: 0.95 },
      { angle: 0, length: lerp(40, 31, o), width: 20, from: 0.36, to: 1 },
    ]) {
      petal(front.data, spec);
    }
    outline(front.data);

    backContext.putImageData(back, 0, 0);
    frontContext.putImageData(front, 0, 0);
  }

  // The lotus is drawn at a whole number of the screen's pixels per art pixel, so it stays crisp.
  function fitLotus() {
    const box = { width: lotusBox.offsetWidth, height: lotusBox.offsetHeight };
    const room = Math.min(box.width, box.height);
    const dpr = window.devicePixelRatio || 1;
    const device = Math.max(1, Math.floor((room * dpr) / ART));
    const size = (device * ART) / dpr;
    art.style.width = `${size}px`;
    art.style.height = `${size}px`;
  }

  /* ---------- The hero: the brain turns, breaks up and comes together ---------- */

  let progress = 0;
  let shown = -1;
  let spin = 0;
  const heroTarget = () => {
    const box = hero.getBoundingClientRect();
    const run = box.height - window.innerHeight;
    return run > 1 ? clamp(-box.top / run) : 1;
  };

  const stage = hero.querySelector('.zhero__stage');
  const piecesCanvas = hero.querySelector('[data-brain-pieces]');
  const beats = Object.fromEntries(
    [...hero.querySelectorAll('[data-beat]')].map((element) => [element.dataset.beat, element]),
  );
  const hint = hero.querySelector('.zhero__hint');
  /** When each beat's words are on screen: in from, in by, out from, out by. */
  const BEATS = {
    open: [-1, -0.5, 0.06, 0.16],
    turn: [0.22, 0.31, 0.4, 0.47],
    pieces: [0.54, 0.62, 0.7, 0.77],
    whole: [0.85, 0.93, 2, 3],
  };
  /** The brain's journey over the hero: where, how large, how far round, how broken. */
  const brainAt = { x: 0, y: 0, half: 100, apart: 0 };

  function placeBrain(p) {
    const W = stage.clientWidth;
    const H = stage.clientHeight;
    const wide = W >= 1024;
    // Beside the words on a wide screen; above or below them on a narrow one.
    const home = wide
      ? { x: W * 0.71, y: H * 0.43, half: Math.min(W * 0.225, H * 0.37) }
      : { x: W * 0.5, y: H * 0.715, half: Math.min(W * 0.4, H * 0.17) };
    const side = wide
      ? { x: W * 0.29, y: H * 0.52, half: Math.min(W * 0.25, H * 0.42) }
      : { x: W * 0.5, y: H * 0.36, half: Math.min(W * 0.44, H * 0.22) };
    const across = still ? 0 : smooth(0.08, 0.32, p) * (1 - smooth(0.72, 0.9, p));
    const grown = still ? 0 : smooth(0.42, 0.6, p) * (1 - smooth(0.68, 0.84, p));
    for (const key of ['x', 'y', 'half']) {
      brainAt[key] = lerp(home[key], side[key], across);
    }
    brainAt.x = lerp(brainAt.x, W * 0.5, grown);
    brainAt.y = lerp(brainAt.y, H * 0.5, grown);
    brainAt.half *= 1 + grown * 0.7;
    brainAt.apart = still ? 0 : smooth(0.44, 0.62, p) * (1 - smooth(0.7, 0.92, p));
    // To face you, a little further while it's in pieces, then the rest of the way round.
    spin = still
      ? 0
      : 72 * smooth(0.08, 0.32, p) + 108 * smooth(0.36, 0.64, p) + 180 * smooth(0.66, 0.97, p);

    // The drawn brain keeps to the same place: it stands in without WebGL, and it's where the
    // brain that jumps sets off from.
    const width = brainAt.half * 1.9;
    heroBrain.style.width = `${width}px`;
    heroBrain.style.transform = `translate(${brainAt.x - width / 2}px, ${brainAt.y - (width * 6) / 14}px)`;
    heroBrainSvg.style.transform = `rotate(${spin}deg)`;
    heroBrain.style.opacity = String(1 - brainAt.apart);

    // The lotus sinks away while the brain is off on its own.
    const near = 1 - smooth(0.06, 0.2, p) * (1 - smooth(0.78, 0.94, p));
    lotusBox.style.opacity = still ? '1' : near.toFixed(3);
    lotusBox.style.transform = `translateY(${still ? 0 : ((1 - near) * 40).toFixed(1)}px)`;

    for (const [name, [from, by, out, gone]] of Object.entries(BEATS)) {
      const on = still ? 1 : smooth(from, by, p) * (1 - smooth(out, gone, p));
      const element = beats[name];
      element.style.opacity = on.toFixed(3);
      element.style.transform = still ? '' : `translateY(${(p < by ? 1 - on : on - 1) * 28}px)`;
      // Words that aren't on screen can't be pressed.
      element.style.pointerEvents = on < 0.5 ? 'none' : '';
      if (name === 'open') {
        hint.style.opacity = on.toFixed(3);
      }
    }
  }

  function drawHero(p) {
    if (Math.abs(p - shown) < 0.0008) {
      return;
    }
    shown = p;
    drawLotus(still ? 1 : smooth(0.6, 1, p));
    placeBrain(p);
  }

  /* ---------- The hero's brain, in pieces (brain-pieces.js) ---------- */

  let pieces = null;
  let piecesFrame = 0;
  let piecesLast = 0;
  let piecesClock = 0;
  // Slow frames in a row. A device that can't keep up gets the drawn brain instead.
  let piecesSlow = 0;
  let heroSeen = true;
  // 0 before it has come together, 1 while it's here, and back to 0 once it has jumped away.
  let present = 0;

  function drawPieces() {
    const here = easeOut(present);
    pieces.draw({
      ...brainAt,
      turn: spin,
      apart: Math.max(brainAt.apart, (1 - here) * 0.8),
      light: smooth(0, 0.5, present),
      seconds: piecesClock,
    });
  }

  function dropPieces() {
    pieces = null;
    hero.classList.remove('has-pieces');
    piecesCanvas.hidden = true;
  }

  function runPieces(time) {
    piecesFrame = 0;
    if (!pieces || held() || document.hidden || !heroSeen) {
      piecesLast = 0;
      if (pieces && still) {
        present = 1;
        drawPieces();
      }
      return;
    }
    const dt = piecesLast ? Math.min(0.1, (time - piecesLast) / 1000) : 0;
    piecesLast = time;
    if (still) {
      present = 1;
      drawPieces();
      return;
    }
    piecesSlow = dt > 0.06 ? piecesSlow + 1 : 0;
    if (piecesSlow > 40) {
      dropPieces();
      return;
    }
    piecesClock += dt;
    present = heroBrain.classList.contains('is-away')
      ? Math.max(0, present - dt * 1.6)
      : Math.min(1, present + dt * 0.7);
    drawPieces();
    piecesFrame = requestAnimationFrame(runPieces);
  }
  const playPieces = () => {
    if (pieces && !piecesFrame) {
      piecesFrame = requestAnimationFrame(runPieces);
    }
  };

  function startPieces() {
    window.nobodyGetsMeBrain
      ?.create(piecesCanvas)
      .then((made) => {
        pieces = made;
        if (pieces) {
          hero.classList.add('has-pieces');
          playPieces();
        }
      })
      .catch(() => {});
    piecesCanvas.addEventListener('webglcontextlost', dropPieces);
    window.addEventListener(
      'pointermove',
      (event) => {
        if (pieces && heroSeen && !held()) {
          const box = piecesCanvas.getBoundingClientRect();
          pieces.stir(event.clientX - box.left, event.clientY - box.top);
        }
      },
      { passive: true },
    );
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(([entry]) => {
        heroSeen = entry.isIntersecting;
        playPieces();
      }).observe(hero);
    }
  }

  /* ---------- The brain that jumps from page to page ---------- */

  const main = document.querySelector('main');
  const runner = document.querySelector('[data-brain-runner]');
  const flip = runner.querySelector('.brain-runner__flip');
  const squash = runner.querySelector('.brain-runner__squash');
  const turn = runner.querySelector('.brain-runner__spin');
  const runnerBrain = runner.querySelector('svg');
  const zones = [...document.querySelectorAll('[data-brain-zone]')].map((element) => ({
    element,
    name: element.dataset.brainZone,
    spot: element.querySelector('[data-brain-spot]'),
    style: null,
  }));
  const heroZone = zones[0];

  function readStyles() {
    for (const zone of zones.slice(1)) {
      const style = getComputedStyle(zone.spot);
      zone.style = {
        pose: style.getPropertyValue('--brain-pose').trim() || 'point',
        face: Number.parseFloat(style.getPropertyValue('--brain-face')) || 1,
        scale: Number.parseFloat(style.getPropertyValue('--brain-scale')) || 1,
      };
    }
  }

  function activeZone() {
    const line = window.innerHeight * 0.55;
    let active = heroZone;
    for (const zone of zones) {
      if (zone.element.getBoundingClientRect().top < line) {
        active = zone;
      }
    }
    return active;
  }

  /** Where a zone's spot is, in the page (relative to main), and how the brain stands there. */
  function target(zone) {
    const page = main.getBoundingClientRect();
    const box = zone.spot.getBoundingClientRect();
    const x = box.left + box.width / 2 - page.left;
    const y = box.top + box.height / 2 - page.top;
    if (zone === heroZone) {
      return { x, y, scale: box.width / runner.offsetWidth, face: 1, pose: 'rest', turn: spin };
    }
    return { x, y, ...zone.style, turn: 0 };
  }

  let at = null;
  let hop = null;
  const now = { x: 0, y: 0, scale: 1, turn: 0, face: 1 };

  function startHop(to, time) {
    const from = at === heroZone && !hop ? target(heroZone) : { ...now };
    const end = target(to);
    const distance = Math.hypot(end.x - from.x, end.y - from.y);
    let toTurn = 0;
    if (to === heroZone) {
      toTurn = end.turn;
    } else if (from.turn > 1) {
      // Out of the lotus, with a somersault into the page.
      toTurn = from.turn + 360 - (from.turn % 360);
    }
    hop = {
      from,
      to,
      start: time,
      duration: clamp(560 + distance * 0.32, 640, 1150),
      height: clamp(70 + distance * 0.28, 90, 300),
      toTurn,
      face: Math.sign(end.x - from.x) || from.face || 1,
    };
    runner.classList.add('is-air');
    runnerBrain.dataset.pose = 'rest';
  }

  function land(zone) {
    runner.classList.remove('is-air');
    if (zone !== heroZone) {
      runnerBrain.dataset.pose = zone.style.pose;
      if (!still && squash.animate) {
        squash.animate(
          [
            { transform: 'scale(1.18, 0.82)' },
            { transform: 'scale(0.94, 1.06)' },
            { transform: 'scale(1, 1)' },
          ],
          { duration: 420, easing: 'cubic-bezier(0.2, 0.8, 0.3, 1)' },
        );
      }
    }
  }

  function moveBrain(time) {
    const zone = activeZone();
    if (!at) {
      at = zone;
      land(zone);
    }
    if ((!hop && zone !== at) || (hop && hop.to !== zone)) {
      startHop(zone, time);
    }
    if (hop) {
      const t = clamp((time - hop.start) / hop.duration);
      const u = easeInOut(t);
      const end = target(hop.to);
      now.x = lerp(hop.from.x, end.x, u);
      now.y = lerp(hop.from.y, end.y, u) - hop.height * 4 * u * (1 - u);
      now.scale = lerp(hop.from.scale, end.scale, u);
      now.turn =
        hop.toTurn === 0 && hop.from.turn === 0
          ? Math.sin(Math.PI * u) * 14 * hop.face
          : lerp(hop.from.turn, hop.toTurn, u);
      now.face = t > 0.85 && hop.to !== heroZone ? end.face : hop.face;
      if (t >= 1) {
        at = hop.to;
        hop = null;
        land(at);
      }
    } else {
      const end = target(at);
      Object.assign(now, end, { turn: at === heroZone ? end.turn : 0 });
    }
    const resting = !hop && at === heroZone;
    runner.classList.toggle('is-on', !resting && !still);
    heroBrain.classList.toggle('is-away', !resting && !still);
    runnerBrain.classList.toggle('is-comic', hop ? hop.to !== heroZone : at !== heroZone);
    const width = runner.offsetWidth;
    const height = runner.offsetHeight;
    runner.style.transform = `translate(${now.x - width / 2}px, ${now.y - height / 2}px) scale(${now.scale})`;
    flip.style.transform = `scaleX(${now.face})`;
    turn.style.transform = `rotate(${now.turn}deg)`;
    return Boolean(hop);
  }

  /* ---------- One loop, only while something moves ---------- */

  let frame = 0;
  let wasHeld = false;
  function tick(time) {
    frame = 0;
    // The navigation is light on the hero's ink, and dark on the paper after it.
    root.classList.toggle('past-ink', hero.getBoundingClientRect().bottom < 40);
    if (still) {
      drawHero(1);
      return;
    }
    if (held()) {
      wasHeld = true;
      return;
    }
    if (wasHeld) {
      wasHeld = false;
      if (hop) {
        // Let go: it carries on from where it was held.
        startHop(hop.to, time);
      }
    }
    const goal = heroTarget();
    progress = Math.abs(goal - progress) < 0.0006 ? goal : lerp(progress, goal, 0.2);
    drawHero(progress);
    const hopping = moveBrain(time);
    if (hopping || progress !== goal) {
      schedule();
    }
  }
  function schedule() {
    if (!frame) {
      frame = requestAnimationFrame(tick);
    }
  }

  /* ---------- The call, looping like a GIF ---------- */

  const gif = document.querySelector('[data-call-gif]');
  const GW = 112;
  const GH = 128;
  let gifContext = null;
  let mark = null;
  let gifClock = 1.2;
  let gifSeen = false;
  let gifLast = 0;
  let gifFrame = 0;

  const DIGITS = {
    0: '111101101101111',
    1: '010110010010111',
    2: '111001111100111',
    3: '111001111001111',
    4: '101101111001001',
    5: '111100111001111',
    6: '111100111101111',
    7: '111001010010010',
    8: '111101111101111',
    9: '111101111001111',
    ':': '000010000010000',
  };
  const C = {
    wall: rgb('#fbe3ec'),
    wallDeep: rgb('#f7c6d9'),
    ink: rgb('#1f1d1a'),
    stage: rgb('#123f43'),
    stageLow: rgb('#1f5559'),
    teal: rgb('#2f6b6f'),
    tealBright: rgb('#4c9296'),
    mint: rgb('#cdebe4'),
    pink: rgb('#ff8fbd'),
    soft: rgb('#c3dcdb'),
    paper: rgb('#fdf0e7'),
    button: rgb('#e3efef'),
  };

  function prepareGif() {
    if (!gif) {
      return;
    }
    gif.width = GW;
    gif.height = GH;
    gifContext = gif.getContext('2d');
    // The Untangle mark, rasterised once into a mask for the voice's circle.
    const maskCanvas = document.createElement('canvas');
    maskCanvas.width = GW;
    maskCanvas.height = GH;
    const m = maskCanvas.getContext('2d', { willReadFrequently: true });
    m.translate(56 - 10.5, 50 - 10);
    m.scale(0.66, 0.66);
    m.strokeStyle = '#fff';
    m.lineWidth = 3.4;
    m.lineCap = 'round';
    m.lineJoin = 'round';
    m.stroke(new Path2D(gif.dataset.mark));
    const pixels = m.getImageData(0, 0, GW, GH).data;
    mark = new Uint8Array(GW * GH);
    for (let p = 0; p < GW * GH; p++) {
      mark[p] = pixels[p * 4 + 3] > 110 ? 1 : 0;
    }
  }

  const inRounded = (x, y, left, top, right, bottom, radius) => {
    const cx = clamp(x, left + radius, right - radius);
    const cy = clamp(y, top + radius, bottom - radius);
    return (x - cx) ** 2 + (y - cy) ** 2 <= radius * radius;
  };

  function drawGif(t) {
    if (!gifContext) {
      return;
    }
    const loop = t % 6.4;
    const guide = loop < 2.6;
    const you = loop >= 3 && loop < 5.8;
    const image = gifContext.createImageData(GW, GH);
    const data = image.data;
    const seconds = 42 + Math.floor(t);
    const clock = `${String(Math.floor(seconds / 60) % 60).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`;
    const bars = Array.from({ length: 9 }, (_, i) => {
      const talking = guide || you;
      const amp = Math.abs(Math.sin(t * 9 + i * 1.7) * Math.sin(t * 4.3 + i * 0.6));
      return talking ? 1 + Math.round(amp * 11 * (1 - Math.abs(i - 4) / 7)) : 1;
    });
    const put = (x, y, c) => {
      const i = (y * GW + x) * 4;
      data[i] = c[0];
      data[i + 1] = c[1];
      data[i + 2] = c[2];
      data[i + 3] = 255;
    };
    for (let y = 0; y < GH; y++) {
      for (let x = 0; x < GW; x++) {
        const threshold = BAYER4[(x & 3) + ((y & 3) << 2)];
        // The wall behind, and the phone's shadow on it.
        let c = y / GH > threshold ? C.wallDeep : C.wall;
        if (inRounded(x, y, 30, 12, 90, 126, 9) && threshold < 0.5) {
          c = C.wallDeep;
        }
        if (inRounded(x, y, 26, 8, 86, 122, 9)) {
          c = C.ink;
          if (inRounded(x, y, 29, 11, 83, 119, 7)) {
            c = (y - 11) / 108 > threshold ? C.stageLow : C.stage;
            const dx = x - 56;
            const dy = y - 50;
            const d = Math.sqrt(dx * dx + dy * dy);
            // The voice's light: rings while it talks.
            if (guide) {
              for (let k = 0; k < 3; k++) {
                const r = 14 + ((t * 14 + k * 9) % 27);
                if (Math.abs(d - r) < 0.9 && threshold < (1 - (r - 14) / 27) * 0.9) {
                  c = C.mint;
                }
              }
            }
            if (d <= 14.5) {
              c = d > 13 ? C.tealBright : C.teal;
              if (mark[y * GW + x]) {
                c = C.paper;
              }
            }
            // Whoever is talking moves the bars: the voice in mint, you in pink.
            const bar = Math.round((x - 34) / 5);
            if (bar >= 0 && bar < 9 && Math.abs(x - (34 + bar * 5)) <= 1) {
              if (Math.abs(y - 86) <= bars[bar]) {
                c = you ? C.pink : C.mint;
              }
            }
            // Speaker, Mute and End.
            for (const [bx, fill] of [
              [42, C.button],
              [56, you ? C.pink : C.button],
              [70, C.pink],
            ]) {
              const bd = Math.hypot(x - bx, y - 108);
              if (bd <= 5.5) {
                c = fill;
                if (bd <= 1.5 || (bx === 70 && Math.abs(y - 108) < 1 && Math.abs(x - bx) <= 3)) {
                  c = C.ink;
                }
              }
            }
          }
          if (y >= 13 && y <= 15 && x >= 48 && x <= 64) {
            c = C.ink;
          }
        }
        put(x, y, c);
      }
    }
    // The call's clock, in a tiny pixel font.
    let x0 = 56 - Math.floor((clock.length * 4 - 1) / 2);
    for (const char of clock) {
      const bits = DIGITS[char];
      for (let b = 0; b < 15; b++) {
        if (bits[b] === '1') {
          put(x0 + (b % 3), 21 + Math.floor(b / 3), C.soft);
        }
      }
      x0 += 4;
    }
    gifContext.putImageData(image, 0, 0);
  }

  function runGif(time) {
    gifFrame = 0;
    const on = gifSeen && !document.hidden && !held() && !still;
    if (!on) {
      gifLast = 0;
      return;
    }
    if (!gifLast || time - gifLast >= 100) {
      gifClock += gifLast ? (time - gifLast) / 1000 : 0;
      gifLast = time;
      drawGif(gifClock);
    }
    gifFrame = requestAnimationFrame(runGif);
  }
  const playGif = () => {
    if (!gifFrame) {
      gifFrame = requestAnimationFrame(runGif);
    }
  };

  /* ---------- Start ---------- */

  function measure() {
    fields.forEach(paintField);
    fitLotus();
    readStyles();
    shown = -1;
    schedule();
    playPieces();
  }

  prepareGif();
  drawGif(gifClock);
  measure();
  progress = heroTarget();
  startPieces();

  let resizing = 0;
  window.addEventListener('resize', () => {
    clearTimeout(resizing);
    resizing = setTimeout(measure, 120);
  });
  window.addEventListener('scroll', schedule, { passive: true });
  window.addEventListener('nobodygetsme:motion', () => {
    schedule();
    playGif();
    playPieces();
  });
  document.addEventListener('visibilitychange', () => {
    playGif();
    playPieces();
  });
  document.fonts?.ready.then(measure);
  if (gif && 'IntersectionObserver' in window) {
    new IntersectionObserver(([entry]) => {
      gifSeen = entry.isIntersecting;
      playGif();
    }).observe(gif);
  }
  reduceMotion.addEventListener('change', (query) => {
    still = query.matches;
    root.classList.toggle('zine-still', still);
    measure();
    playGif();
  });

  // For the tests: where the brain is, and whether it's on its way somewhere.
  window.nobodyGetsMeZine = Object.freeze({
    get spot() {
      return at ? at.name : null;
    },
    get hopping() {
      return Boolean(hop);
    },
    get progress() {
      return progress;
    },
    get turn() {
      return spin;
    },
  });
})();

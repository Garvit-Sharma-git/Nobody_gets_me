/*
 * The homepage story: one GSAP ScrollTrigger, and one progress value from 0 (the top of the
 * page) to 1 (the final call to action, centred under the navigation). Everything on the
 * homepage that moves with the story reads that one value from here: the Thought Field
 * (field.js), the process path, the Clarity Card and the philosophy's statements (site.js).
 * Nothing else on the homepage creates a ScrollTrigger.
 *
 * The progress is the story's own timeline, not a share of the page's height. Each chapter is
 * a landmark on it (data-story-at: the progress when the chapter's top reaches the middle of
 * the screen), and between landmarks the progress follows the scroll evenly. So the chapters
 * stay in the order they're written, and each one owns its stretch of the story:
 *
 *    0–15%  hero: the quiet message becomes surrounded by thoughts; then the call, as they wait
 *   15–30%  the clutter develops into possible interpretations
 *   30–45%  thoughts separate into facts and assumptions
 *   45–65%  thoughts move through the four stages of a Clarity Session
 *   65–85%  the fragments form the Clarity Card, held on screen while they do
 *   85–92%  a pause, and what the app is (the thoughts step back)
 *   92–100% the final call to action, and a resolved composition around it
 *
 * Pricing follows, after the story has ended. Scrolling stays natural: the value follows the
 * scroll, eased a little, the same in both directions. A load, a refresh or a jump (a link to a
 * section, back and forward) sets it straight to wherever the page is. The pause control holds
 * it where it is (and lets go of the card's hold, so the page simply scrolls); resuming eases
 * it on from there. With reduced motion every reader shows its still, finished state instead.
 */
(() => {
  const story = document.querySelector('[data-story]');
  if (!story) {
    return;
  }
  const root = document.documentElement;
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const ScrollTrigger = window.gsap && window.ScrollTrigger;
  if (ScrollTrigger) {
    window.gsap.registerPlugin(window.ScrollTrigger);
  }

  const clamp = (value, min = 0, max = 1) => Math.min(max, Math.max(min, value));

  /** The story's bands, as shares of its progress. */
  const BANDS = Object.freeze({
    hero: [0, 0.15],
    meanings: [0.15, 0.3],
    facts: [0.3, 0.45],
    process: [0.45, 0.65],
    card: [0.65, 0.85],
    pause: [0.85, 0.92],
    resolve: [0.92, 1],
  });

  /** The Clarity Card, step by step, inside its band. */
  const CARD = Object.freeze({
    prepare: [0.65, 0.68],
    outline: [0.68, 0.71],
    situation: [0.71, 0.74],
    facts: [0.74, 0.77],
    perspective: [0.77, 0.8],
    next: [0.8, 0.83],
    resolve: [0.83, 0.85],
  });

  /** Each of the card's seven rows comes in over its own stretch, the last one slowest. */
  const CARD_ROWS = Object.freeze([
    [0.71, 0.728],
    [0.722, 0.74],
    [0.74, 0.758],
    [0.755, 0.773],
    [0.77, 0.788],
    [0.784, 0.802],
    [0.8, 0.83],
  ]);

  /**
   * The card is held on screen from just before its outline (HOLD.from) until it has been put
   * together (HOLD.to) and then a little longer, to be read. In scroll, the assembly takes
   * ASSEMBLY screen-heights and the reading READ more: what reading it needs, nothing more.
   */
  const HOLD = Object.freeze({ from: 0.675, to: 0.85 });
  const ASSEMBLY = 1.3;
  const READ = 0.6;

  const end = story.querySelector('[data-story-end]');
  const runway = story.querySelector('[data-story-runway]');
  const pin = runway?.querySelector('[data-story-pin]');
  const space = runway?.querySelector('[data-story-space]');
  const nav = document.querySelector('[data-nav]');

  let length = 1;
  let knots = [
    [0, 0],
    [1, 1],
  ];
  let target = 0;
  let shown = 0;
  let frozen = root.classList.contains('motion-paused');
  let frame = 0;
  let last = 0;
  let marks = {};
  let held = null;
  let measured = { from: 0, to: 0 };
  const readers = new Set();
  const refreshers = new Set();
  const holders = new Set();

  const docTop = (element) => element.getBoundingClientRect().top + window.scrollY;
  const navBottom = () => (nav ? nav.getBoundingClientRect().bottom : 0);

  /** Where progress reaches 1: the final call to action, centred in the space under the navigation. */
  const measureLength = () => {
    if (!end) {
      return Math.max(1, root.scrollHeight - window.innerHeight);
    }
    const box = end.getBoundingClientRect();
    const middle = (window.innerHeight + navBottom()) / 2;
    return Math.max(1, box.top + window.scrollY + box.height / 2 - middle);
  };

  /** Where the card's hold starts, in scroll: when the card reaches the top it's held at. */
  const holdStart = () => docTop(runway) - (parseFloat(pin.style.top) || 0);

  /**
   * The card's runway: the scroll it stays held for, just what the assembly and a moment's
   * reading need. On a short screen the card is drawn a little smaller, so it's always whole
   * below the navigation while it's held.
   */
  const sizeRunway = () => {
    if (!runway || !pin || !space) {
      return;
    }
    space.style.height = '0px';
    if (reduceMotion || held) {
      return;
    }
    const vh = window.innerHeight;
    const height = pin.offsetHeight;
    const bar = navBottom();
    const room = vh - bar - 24;
    const scale = height > room ? Math.max(0.72, room / height) : 1;
    pin.style.transform = scale < 1 ? `scale(${scale.toFixed(3)})` : '';
    const top = Math.max(bar + 12, (vh - height * scale) / 2 + bar / 2);
    pin.style.top = `${Math.round(top)}px`;
    space.style.height = `${Math.round((ASSEMBLY + READ) * vh)}px`;
  };

  /**
   * The story's landmarks, in scroll: 0 at the top; each chapter marked data-story-at when its
   * top reaches the middle of the screen; the card's hold, and the end of its assembly; and 1
   * at the final call to action. Each is kept a little after the last, so the story only
   * ever moves forward as the page goes down.
   */
  const measureKnots = () => {
    const middle = window.innerHeight / 2;
    const list = [[0, 0]];
    story.querySelectorAll('[data-story-at]').forEach((element) => {
      list.push([docTop(element) - middle, Number(element.dataset.storyAt)]);
    });
    if (runway && pin && space) {
      const start = holdStart();
      list.push([start, HOLD.from]);
      list.push([start + ASSEMBLY * window.innerHeight, HOLD.to]);
    }
    list.push([length, 1]);
    list.sort((a, b) => a[1] - b[1]);
    for (let i = 1; i < list.length; i++) {
      list[i][0] = Math.max(list[i][0], list[i - 1][0] + 1);
    }
    knots = list;
  };

  /** The story's progress at a scroll position, along its landmarks. */
  const toProgress = (y) => {
    if (y <= knots[0][0]) {
      return knots[0][1];
    }
    for (let i = 1; i < knots.length; i++) {
      const [y1, p1] = knots[i];
      if (y <= y1) {
        const [y0, p0] = knots[i - 1];
        return p0 + ((p1 - p0) * (y - y0)) / (y1 - y0);
      }
    }
    return 1;
  };

  /** The scroll position at which the story reaches a progress. */
  const toScroll = (p) => {
    const share = clamp(p);
    for (let i = 1; i < knots.length; i++) {
      const [y1, p1] = knots[i];
      if (share <= p1) {
        const [y0, p0] = knots[i - 1];
        return y0 + ((y1 - y0) * (share - p0)) / Math.max(1e-9, p1 - p0);
      }
    }
    return knots[knots.length - 1][0];
  };

  /** Where the card's hold really starts and ends, as shares of the story. */
  const measureHold = () => {
    if (!runway || !pin || !space) {
      return;
    }
    const start = holdStart();
    measured = { from: toProgress(start), to: toProgress(start + space.offsetHeight) };
  };

  const publish = () => {
    story.dataset.progress = shown.toFixed(4);
    for (const read of readers) {
      read(shown);
    }
  };

  // Eased towards the scroll position with a time constant, so it reads the same both ways.
  const TAU = 110;
  const step = (now) => {
    frame = 0;
    const dt = Math.min(250, now - last);
    last = now;
    shown += (target - shown) * (1 - Math.exp(-dt / TAU));
    if (Math.abs(target - shown) < 0.0002) {
      shown = target;
    }
    publish();
    if (shown !== target && !frozen) {
      frame = requestAnimationFrame(step);
    }
  };

  const run = () => {
    if (!frame && !frozen) {
      last = performance.now();
      frame = requestAnimationFrame(step);
    }
  };

  /**
   * A big change at once is a jump (a link, a refresh, back or forward): go straight there.
   * It's the scroll's own change that counts, so scrolling fast never snaps, it only eases.
   */
  const JUMP = 0.1;
  const aim = (value, { jump = false } = {}) => {
    const before = target;
    target = clamp(value);
    if (frozen) {
      return;
    }
    if (jump || reduceMotion || Math.abs(target - before) > JUMP) {
      cancelAnimationFrame(frame);
      frame = 0;
      shown = target;
      publish();
      return;
    }
    run();
  };

  const fromScroll = () => toProgress(window.scrollY);

  /**
   * Points in the story where something on the page is reached: the progress when its top,
   * and its bottom, pass a line on the screen, two thirds of the way down unless it says
   * otherwise (data-story-line): the process's stages, the philosophy's statements.
   */
  const measureMarks = () => {
    marks = {};
    story.querySelectorAll('[data-story-mark]').forEach((element) => {
      const line = window.innerHeight * (Number(element.dataset.storyLine) || 0.66);
      const top = docTop(element);
      marks[element.dataset.storyMark] = {
        at: toProgress(top - line),
        end: toProgress(top + element.offsetHeight - line),
      };
    });
  };

  const refresh = () => {
    // Held by the pause control, with the card's hold let go, the story keeps its measures:
    // they're taken again, with the hold, when it's let go.
    if (!held) {
      length = measureLength();
      measureKnots();
      measureMarks();
      measureHold();
    }
    for (const fn of refreshers) {
      fn();
    }
  };

  if (ScrollTrigger) {
    ScrollTrigger.addEventListener('refreshInit', sizeRunway);
    // The one trigger: it reads the scroll, and the landmarks turn it into the story.
    ScrollTrigger.create({
      id: 'story',
      start: 0,
      end: () => measureLength(),
      // While it measures the page again, its updates use the old landmarks: the refresh
      // itself aims, with the new ones, as soon as it's done.
      onUpdate: (self) => {
        if (!window.ScrollTrigger.isRefreshing) {
          aim(toProgress(self.scroll()));
        }
      },
      onRefresh: (self) => {
        refresh();
        aim(toProgress(self.scroll()));
      },
    });
  } else {
    // Without GSAP the page still tells the story, from the scroll itself, measured again
    // whenever the page changes shape (keeping the reader where they are).
    const remeasure = () => {
      const y = window.scrollY;
      sizeRunway();
      window.scrollTo(0, y);
      refresh();
      aim(fromScroll(), { jump: true });
    };
    sizeRunway();
    window.addEventListener('scroll', () => aim(fromScroll()), { passive: true });
    window.addEventListener('resize', remeasure);
    window.addEventListener('load', remeasure);
    document.fonts?.ready.then(remeasure);
    if ('ResizeObserver' in window) {
      let pending = 0;
      let height = 0;
      new ResizeObserver(([entry]) => {
        const next = Math.round(entry.contentRect.height);
        if (Math.abs(next - height) > 1) {
          height = next;
          clearTimeout(pending);
          pending = setTimeout(remeasure, 200);
        }
      }).observe(story);
    }
  }
  const measureAll = () => {
    if (ScrollTrigger) {
      window.ScrollTrigger.refresh();
    } else {
      sizeRunway();
      refresh();
    }
  };
  refresh();
  aim(fromScroll(), { jump: true });

  // Back and forward can bring the page back from memory: read the scroll again.
  window.addEventListener('pageshow', (event) => {
    if (event.persisted) {
      if (ScrollTrigger) {
        ScrollTrigger.refresh();
      } else {
        refresh();
        aim(fromScroll(), { jump: true });
      }
    }
  });

  /*
   * The pause control holds the story where it is. It also lets go of the card's hold, so the
   * page simply scrolls while nothing moves, keeping what's on screen where it is. Resuming
   * gives the hold back (keeping the reader at the same place in the page) and eases the story
   * on from where it was to where the page now is.
   */
  const letGo = () => {
    if (!space || reduceMotion || !space.offsetHeight) {
      return;
    }
    const extra = space.offsetHeight;
    const start = holdStart();
    const y = window.scrollY;
    held = { y, extra, start };
    space.style.height = '0px';
    if (y > start + extra) {
      window.scrollTo(0, y - extra);
    } else if (y > start) {
      window.scrollTo(0, start);
    }
    held.at = window.scrollY;
  };
  const holdAgain = () => {
    const was = held;
    held = null;
    if (!was) {
      return;
    }
    const y = window.scrollY;
    sizeRunway();
    if (y === was.at) {
      window.scrollTo(0, was.y);
    } else if (y > was.start) {
      window.scrollTo(0, y + space.offsetHeight);
    }
  };
  window.addEventListener('nobodygetsme:motion', (event) => {
    const paused = Boolean(event.detail?.paused);
    if (paused === frozen) {
      return;
    }
    frozen = paused;
    if (paused) {
      cancelAnimationFrame(frame);
      frame = 0;
      for (const fn of holders) {
        fn(true);
      }
      letGo();
      measureAll();
    } else {
      holdAgain();
      for (const fn of holders) {
        fn(false);
      }
      measureAll();
      aim(fromScroll());
      run();
    }
  });

  window.nobodyGetsMeStory = Object.freeze({
    BANDS,
    CARD: Object.freeze({ ...CARD, rows: CARD_ROWS }),
    HOLD,
    /** Where the card's hold actually starts and ends on this screen. */
    get held() {
      return measured;
    },
    get marks() {
      return marks;
    },
    /** The story's landmarks on this screen: [scroll px, progress] pairs, in order. */
    get knots() {
      return knots.map(([y, p]) => [Math.round(y), p]);
    },
    /** Still (reduced motion): readers show their finished state, whatever the progress. */
    still: reduceMotion,
    get progress() {
      return shown;
    },
    get target() {
      return target;
    },
    get paused() {
      return frozen;
    },
    /** The scroll, in px, at which the story reaches `share`. */
    scrollFor: (share) => toScroll(share),
    /** The story's progress when the page has scrolled `y` px. */
    progressAt: (y) => toProgress(y),
    /** Calls `read(progress)` now and whenever the progress changes. */
    subscribe(read) {
      readers.add(read);
      read(shown);
      return () => readers.delete(read);
    },
    /** Calls `fn()` whenever the page is measured again (a resize, fonts, a demo growing). */
    onRefresh(fn) {
      refreshers.add(fn);
      return () => refreshers.delete(fn);
    },
    /** Calls `fn(paused)` when the pause control holds the story, and when it lets go. */
    onHold(fn) {
      holders.add(fn);
      return () => holders.delete(fn);
    },
    /** How many ScrollTriggers this page has made: there should only ever be this one. */
    get triggers() {
      return ScrollTrigger ? window.ScrollTrigger.getAll().length : 0;
    },
  });
  window.dispatchEvent(new CustomEvent('nobodygetsme:story'));
})();

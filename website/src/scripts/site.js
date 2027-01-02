/*
 * The website's interactions: links into the app, the navigation, the demos, the pause, the FAQ
 * and the journal. The event interface below records a fixed list of events on the page; they go
 * to Google Analytics only for a visitor who allowed it, and nothing is loaded from Google before.
 */
(() => {
  const root = document.documentElement;
  const styles = getComputedStyle(root);
  const ms = (name) => parseFloat(styles.getPropertyValue(name)) || 0;
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const gsap = window.gsap;
  const ScrollTrigger = window.ScrollTrigger;
  if (gsap && ScrollTrigger) {
    gsap.registerPlugin(ScrollTrigger);
  }

  /*
   * Events. Only these names, and only these details: where it happened and which page or demo
   * it was about. Never anything someone typed or chose in a demo.
   */
  const EVENTS = new Set([
    'page_view',
    'hero_cta_click',
    'navigation_click',
    'demo_start',
    'demo_completion',
    'pricing_view',
    'pricing_cta_click',
    'journal_article_open',
    'signup_initiation',
    'plus_request_click',
  ]);
  const DETAILS = ['target', 'demo', 'slug'];
  const recorded = (window.nobodyGetsMeEvents = []);

  function track(name, details = {}) {
    if (!EVENTS.has(name)) {
      return;
    }
    const event = { name, path: location.pathname, at: Date.now() };
    for (const key of DETAILS) {
      if (typeof details[key] === 'string') {
        event[key] = details[key].slice(0, 120);
      }
    }
    recorded.push(event);
    if (recorded.length > 200) {
      recorded.shift();
    }
    window.dispatchEvent(new CustomEvent('nobodygetsme:event', { detail: event }));
    send(event);
  }

  /*
   * Google Analytics, only after "Allow". Until then nothing is loaded from Google and no cookie
   * is set; the only thing kept is the answer itself, in this browser. A browser that sends Global
   * Privacy Control has already answered no. Advertising features stay off either way.
   */
  const analyticsId = document.querySelector('meta[name="analytics-id"]')?.content ?? '';
  const CHOICE = 'analytics-choice';
  let counting = false;
  let loaded = false;

  function choice() {
    try {
      const saved = localStorage.getItem(CHOICE);
      if (saved === 'yes' || saved === 'no') {
        return saved;
      }
    } catch {
      return 'no';
    }
    return navigator.globalPrivacyControl ? 'no' : null;
  }

  function send(event) {
    // Analytics counts the page view itself.
    if (!counting || event.name === 'page_view') {
      return;
    }
    const details = {};
    for (const key of DETAILS) {
      if (event[key]) {
        details[key] = event[key];
      }
    }
    window.gtag('event', event.name, details);
  }

  function startCounting() {
    if (!analyticsId || counting) {
      return;
    }
    window[`ga-disable-${analyticsId}`] = false;
    if (!loaded) {
      loaded = true;
      window.dataLayer = window.dataLayer || [];
      window.gtag = function gtag() {
        window.dataLayer.push(arguments);
      };
      window.gtag('consent', 'default', {
        analytics_storage: 'granted',
        ad_storage: 'denied',
        ad_user_data: 'denied',
        ad_personalization: 'denied',
      });
      window.gtag('js', new Date());
      window.gtag('config', analyticsId, {
        allow_google_signals: false,
        allow_ad_personalization_signals: false,
      });
      const script = document.createElement('script');
      script.async = true;
      script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(analyticsId)}`;
      document.head.append(script);
    }
    counting = true;
    recorded.forEach(send);
  }

  function stopCounting() {
    counting = false;
    if (!analyticsId) {
      return;
    }
    window[`ga-disable-${analyticsId}`] = true;
    // Analytics keeps its cookies (_ga and _ga_<id>) on the widest domain it can: clear each.
    const parts = location.hostname.split('.');
    const domains = parts.map((_, i) => parts.slice(i).join('.')).filter((d) => d.includes('.'));
    for (const cookie of document.cookie.split('; ')) {
      const name = cookie.split('=')[0];
      if (name.startsWith('_ga')) {
        document.cookie = `${name}=; Max-Age=0; path=/`;
        for (const domain of domains) {
          document.cookie = `${name}=; Max-Age=0; path=/; domain=.${domain}`;
        }
      }
    }
  }

  const consent = document.querySelector('[data-consent]');
  const reopen = document.querySelector('[data-consent-open]');
  if (analyticsId && consent) {
    let asker = null;
    const answer = (value) => {
      try {
        localStorage.setItem(CHOICE, value);
      } catch {
        // Nowhere to keep the answer: it holds for this page.
      }
      consent.hidden = true;
      if (value === 'yes') {
        startCounting();
      } else {
        stopCounting();
      }
      asker?.focus();
      asker = null;
    };
    consent.querySelectorAll('[data-consent-choice]').forEach((button) => {
      button.addEventListener('click', () => answer(button.dataset.consentChoice));
    });
    reopen?.addEventListener('click', () => {
      asker = reopen;
      consent.hidden = false;
      consent.querySelector('[data-consent-choice]').focus();
    });
    const saved = choice();
    if (saved === 'yes') {
      startCounting();
    } else if (saved === null) {
      consent.hidden = false;
    }
  }

  window.nobodyGetsMe = Object.freeze({ track });
  track('page_view');

  // Links into the app. While previewing locally, they go to the app's dev server instead.
  const local = ['localhost', '127.0.0.1'].includes(location.hostname);
  const appUrl = local
    ? 'http://localhost:8081'
    : (document.querySelector('meta[name="app-url"]')?.content ?? '').replace(/\/+$/, '');
  document.querySelectorAll('[data-app-link]').forEach((link) => {
    link.href = appUrl + (link.dataset.path ?? '');
  });

  document.addEventListener('click', (event) => {
    const link = event.target.closest('a');
    if (!link) {
      return;
    }
    const target = link.dataset.path ?? link.getAttribute('href') ?? '';
    if (link.dataset.track) {
      track(link.dataset.track, {
        target,
        slug: link.dataset.track === 'journal_article_open' ? target.split('/').pop() : undefined,
      });
    }
    if (
      link.hasAttribute('data-app-link') &&
      ['/auth/age', '/request-plus'].includes(link.dataset.path)
    ) {
      track('signup_initiation', { target });
    }
  });

  const viewed = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) {
          viewed.unobserve(entry.target);
          track(entry.target.dataset.trackView);
        }
      }
    },
    { threshold: 0.3 },
  );
  document.querySelectorAll('[data-track-view]').forEach((element) => viewed.observe(element));

  // The navigation firms into glass after 48px.
  const nav = document.querySelector('[data-nav]');
  if (nav) {
    let ticking = false;
    const update = () => {
      ticking = false;
      nav.classList.toggle('is-scrolled', window.scrollY > 48);
    };
    window.addEventListener(
      'scroll',
      () => {
        if (!ticking) {
          ticking = true;
          requestAnimationFrame(update);
        }
      },
      { passive: true },
    );
    update();
  }

  // The full-screen menu on smaller screens.
  const menu = document.querySelector('[data-menu]');
  const openButton = document.querySelector('[data-menu-open]');
  if (menu && openButton) {
    const closeButton = menu.querySelector('[data-menu-close]');
    let closeTimer = 0;
    const focusables = () => [...menu.querySelectorAll('a, button')];

    const open = () => {
      clearTimeout(closeTimer);
      menu.hidden = false;
      document.body.classList.add('is-locked');
      openButton.setAttribute('aria-expanded', 'true');
      requestAnimationFrame(() => {
        menu.classList.add('is-open');
        closeButton.focus();
      });
    };
    const close = ({ restoreFocus = true } = {}) => {
      if (menu.hidden) {
        return;
      }
      menu.classList.remove('is-open');
      openButton.setAttribute('aria-expanded', 'false');
      document.body.classList.remove('is-locked');
      closeTimer = setTimeout(() => {
        menu.hidden = true;
      }, ms('--t-modal'));
      if (restoreFocus) {
        openButton.focus();
      }
    };

    openButton.addEventListener('click', open);
    closeButton.addEventListener('click', () => close());
    menu.addEventListener('click', (event) => {
      if (event.target.closest('a')) {
        close({ restoreFocus: false });
      }
    });
    menu.addEventListener('keydown', (event) => {
      if (event.key === 'Escape') {
        close();
      }
      if (event.key === 'Tab') {
        const items = focusables();
        const first = items[0];
        const last = items[items.length - 1];
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }
    });
    window.matchMedia('(min-width: 1024px)').addEventListener('change', (query) => {
      if (query.matches) {
        close({ restoreFocus: false });
      }
    });
  }

  // Everything below moves only with motion allowed (and not held by the pause control);
  // every demo still works without it.
  const moving = () =>
    Boolean(gsap) && !reduceMotion.matches && !root.classList.contains('motion-paused');
  const clamp = (value, min = 0, max = 1) => Math.min(max, Math.max(min, value));

  // On the homepage, the story (story.js) is the one source of where things are as you scroll.
  const story = window.nobodyGetsMeStory ?? null;
  const inStory = (element) => Boolean(story && element.closest('[data-story]'));

  // What happened versus what you think: sort five thoughts, with no score.
  const FEEDBACK = {
    'fact:know': 'That’s something you can see: the message shows as read.',
    'fact:assume':
      'This one you can actually see: the message shows as read. You could move it to what you know.',
    'interpretation:assume':
      'A possible reading. It might be true, and it isn’t something you can see yet.',
    'interpretation:know':
      'It can feel certain. It’s still a possible reading, not something you can see yet. You could move it to what you’re assuming.',
  };
  const TAGS = { fact: 'Something you can see', interpretation: 'A possible reading' };

  document.querySelectorAll('[data-fact-demo]').forEach((demo) => {
    const pool = demo.querySelector('[data-pool]');
    const choose = demo.querySelector('[data-choose]');
    const selectedText = demo.querySelector('[data-selected]');
    const feedback = demo.querySelector('[data-feedback]');
    const end = demo.querySelector('[data-end]');
    const hint = demo.querySelector('[data-hint]');
    const bins = {
      know: demo.querySelector('[data-bin="know"]'),
      assume: demo.querySelector('[data-bin="assume"]'),
    };
    const lists = {
      know: bins.know.querySelector('[data-list]'),
      assume: bins.assume.querySelector('[data-list]'),
    };
    const original = pool.innerHTML;
    const total = pool.children.length;
    let selected = null;
    let started = false;

    const count = () => {
      for (const key of ['know', 'assume']) {
        bins[key].querySelector('[data-count]').textContent = String(lists[key].children.length);
      }
    };

    /** The receiving column takes the statement in with a small lift. */
    const receive = (bin) => {
      bins[bin].classList.remove('is-receiving');
      void bins[bin].offsetWidth;
      bins[bin].classList.add('is-receiving');
    };

    /** Flies an element from where it was to where it now is. */
    const fly = (element, from, bin) => {
      if (!moving()) {
        return;
      }
      const to = element.getBoundingClientRect();
      const even = element.parentElement.children.length % 2 === 0;
      const settled = bin === 'assume' ? { rotate: even ? 1 : -1.2, y: -2 } : { rotate: 0, y: 0 };
      gsap.fromTo(
        element,
        {
          x: from.left - to.left,
          y: from.top - to.top,
          rotate: -5,
          scale: 1.08,
          zIndex: 5,
        },
        {
          x: 0,
          ...settled,
          scale: 1,
          duration: 0.9,
          ease: 'power3.inOut',
          clearProps: 'transform,zIndex',
        },
      );
    };

    const describe = (item, bin) => {
      feedback.textContent = FEEDBACK[`${item.dataset.kind}:${bin}`];
    };

    const label = (move, statement, bin) => {
      const other = bin === 'know' ? 'What I’m assuming' : 'What I know';
      move.textContent = 'Move';
      move.setAttribute('aria-label', `Move ${statement} to ${other}`);
    };

    /** Lets go of the thought being placed, without placing it. */
    const deselect = () => {
      if (!selected) {
        return;
      }
      const chip = selected;
      selected = null;
      chip.setAttribute('aria-pressed', 'false');
      choose.hidden = true;
      demo.classList.remove('is-choosing');
      chip.focus({ preventScroll: true });
    };

    const select = (chip) => {
      if (chip === selected) {
        deselect();
        return;
      }
      selected = chip;
      pool.querySelectorAll('[data-statement]').forEach((item) => {
        item.setAttribute('aria-pressed', String(item === chip));
      });
      // Shown first, so the question is announced when it's written.
      choose.hidden = false;
      selectedText.textContent = `Where does ${chip.textContent} belong?`;
      demo.classList.add('is-choosing');
      if (!started) {
        started = true;
        track('demo_start', { demo: 'fact-assumption' });
      }
    };

    const makePlaced = (chip, bin) => {
      const item = document.createElement('li');
      item.className = 'placed';
      item.dataset.kind = chip.dataset.kind;
      item.dataset.statement = chip.dataset.statement;
      const text = document.createElement('span');
      text.textContent = chip.textContent;
      const tag = document.createElement('small');
      tag.className = 'placed__tag';
      tag.textContent = TAGS[chip.dataset.kind];
      text.append(tag);
      // A guess can carry a thinking habit: a way of reading the moment, never a label for anyone.
      if (chip.dataset.habit) {
        const habit = document.createElement('small');
        habit.className = 'placed__habit';
        habit.textContent = `Thinking habit: ${chip.dataset.habit}`;
        text.append(habit);
      }
      const move = document.createElement('button');
      move.type = 'button';
      move.className = 'placed__move';
      move.addEventListener('click', () => {
        const to = item.parentElement === lists.know ? 'assume' : 'know';
        const from = item.getBoundingClientRect();
        lists[to].append(item);
        fly(item, from, to);
        receive(to);
        count();
        label(move, chip.textContent, to);
        describe(item, to);
        move.focus({ preventScroll: true });
      });
      label(move, chip.textContent, bin);
      item.append(text, move);
      return item;
    };

    const place = (bin) => {
      if (!selected) {
        return;
      }
      const chip = selected;
      selected = null;
      const from = chip.getBoundingClientRect();
      const item = makePlaced(chip, bin);
      lists[bin].append(item);
      chip.parentElement.remove();
      fly(item, from, bin);
      receive(bin);
      count();
      describe(chip, bin);
      choose.hidden = true;
      demo.classList.remove('is-choosing');
      if (lists.know.children.length + lists.assume.children.length === total) {
        hint.hidden = true;
        end.hidden = false;
        track('demo_completion', { demo: 'fact-assumption' });
        demo.querySelector('[data-reset]').focus({ preventScroll: true });
      } else {
        pool.querySelector('[data-statement]')?.focus({ preventScroll: true });
      }
    };

    pool.addEventListener('click', (event) => {
      const chip = event.target.closest('[data-statement]');
      if (chip) {
        select(chip);
        if (selected) {
          demo.querySelector('[data-place="know"]').focus({ preventScroll: true });
        }
      }
    });
    demo.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && selected) {
        event.preventDefault();
        deselect();
      }
    });
    demo.querySelectorAll('[data-place]').forEach((button) => {
      button.addEventListener('click', () => place(button.dataset.place));
    });
    // While a statement waits, the columns themselves take it too.
    for (const [key, bin] of Object.entries(bins)) {
      bin.addEventListener('click', (event) => {
        if (selected && !event.target.closest('button')) {
          place(key);
        }
      });
    }
    demo.querySelector('[data-reset]').addEventListener('click', () => {
      pool.innerHTML = original;
      lists.know.replaceChildren();
      lists.assume.replaceChildren();
      count();
      feedback.textContent = '';
      end.hidden = true;
      hint.hidden = false;
      choose.hidden = true;
      demo.classList.remove('is-choosing');
      selected = null;
      started = false;
      if (moving()) {
        gsap.from(pool.querySelectorAll('.tile'), {
          y: 24,
          opacity: 0,
          duration: 0.5,
          ease: 'power3.out',
          stagger: 0.06,
          clearProps: 'all',
        });
      }
      pool.querySelector('[data-statement]')?.focus();
    });
  });

  // One moment, many meanings. Changing the situation folds its readings back into the
  // message, and the next situation's readings branch out of its message. Choosing a reading
  // looks at it on its own: it comes forward, the others step back, and so does the field.
  document.querySelectorAll('[data-perspective]').forEach((selector) => {
    const tabs = [...selector.querySelectorAll('[role="tab"]')];
    const panels = [...selector.querySelectorAll('[data-panel]')];
    const stage = selector.querySelector('[data-pstage]');
    const note = selector.querySelector('[data-focus-note]');
    let timeline = null;

    const announce = (name, detail) => {
      window.dispatchEvent(new CustomEvent(`nobodygetsme:${name}`, { detail }));
    };

    /** Lets go of the reading being looked at, if there is one. */
    const unfocus = ({ quiet = false } = {}) => {
      const pressed = stage.querySelector('.reading[aria-pressed="true"]');
      if (!pressed) {
        return;
      }
      pressed.setAttribute('aria-pressed', 'false');
      stage.classList.remove('is-focusing');
      if (moving()) {
        gsap.to(pressed, {
          scale: 1,
          y: 0,
          duration: 0.4,
          ease: 'power3.out',
          clearProps: 'transform',
        });
      } else {
        gsap?.set(pressed, { clearProps: 'transform' });
      }
      if (!quiet) {
        note.textContent = 'Back to all three readings.';
      }
      announce('focus', { index: -1 });
    };

    const focus = (reading) => {
      const panel = reading.closest('[data-panel]');
      const readings = [...panel.querySelectorAll('.reading')];
      const index = readings.indexOf(reading);
      const already = reading.getAttribute('aria-pressed') === 'true';
      unfocus({ quiet: true });
      if (already) {
        note.textContent = 'Back to all three readings.';
        return;
      }
      reading.setAttribute('aria-pressed', 'true');
      stage.classList.add('is-focusing');
      note.textContent = `Looking at one reading on its own: “${reading.querySelector('.reading__text').textContent}” It’s one possibility.`;
      if (moving()) {
        gsap.fromTo(
          reading,
          { scale: 1, y: 0 },
          { scale: 1.06, y: -6, duration: 0.5, ease: 'back.out(1.6)' },
        );
      }
      announce('focus', { index });
      track('demo_start', { demo: 'perspective-reading' });
    };

    /** How far each of a panel's parts sits from its message, so they can come out of it. */
    const offsets = (panel) => {
      const message = panel.querySelector('.pstage__message').getBoundingClientRect();
      const cx = message.left + message.width / 2;
      const cy = message.top + message.height / 2;
      return [...panel.querySelectorAll('.reading-slot, .pstage__next')].map((part) => {
        const box = part.getBoundingClientRect();
        return { part, x: cx - (box.left + box.width / 2), y: cy - (box.top + box.height / 2) };
      });
    };

    const PARTS = '.reading-slot, .pstage__next, .pstage__message';
    /** Shows one panel, plainly, with nothing left mid-move in any of them. */
    const settle = (next) => {
      panels.forEach((panel) => {
        gsap?.set(panel.querySelectorAll(PARTS), { clearProps: 'all' });
        panel.hidden = panel !== next;
      });
    };
    /** The next situation's readings branch out of its message. */
    const arrive = (panel, into = gsap.timeline()) => {
      const arriving = offsets(panel);
      into
        .from(panel.querySelector('.pstage__message'), {
          scale: 1.12,
          opacity: 0,
          duration: 0.5,
          ease: 'power3.out',
          clearProps: 'transform,opacity',
        })
        .from(
          arriving.map((item) => item.part),
          {
            x: (index) => arriving[index].x,
            y: (index) => arriving[index].y,
            scale: 0.3,
            opacity: 0,
            rotate: (index) => [-8, 7, -5, 6][index] ?? 0,
            duration: 0.9,
            ease: 'expo.out',
            stagger: 0.09,
            clearProps: 'transform,opacity',
          },
          '-=0.28',
        );
      return into;
    };

    const swap = (current, next) => {
      // A change while the last one is still moving: stop it where it is and start clean.
      const interrupted = Boolean(timeline?.isActive());
      timeline?.kill();
      timeline = null;
      if (!moving() || !current || interrupted) {
        settle(next);
        if (moving()) {
          timeline = arrive(next);
        }
        return;
      }
      const leaving = offsets(current);
      timeline = gsap.timeline();
      timeline
        .to(
          leaving.map((item) => item.part),
          {
            x: (index) => leaving[index].x * 0.85,
            y: (index) => leaving[index].y * 0.85,
            scale: 0.4,
            opacity: 0,
            filter: 'blur(6px)',
            duration: 0.44,
            ease: 'power2.in',
            stagger: 0.04,
          },
        )
        .to(
          current.querySelector('.pstage__message'),
          { scale: 0.86, opacity: 0, duration: 0.3, ease: 'power2.in' },
          '-=0.2',
        )
        .add(() => {
          settle(next);
          arrive(next, timeline);
        });
    };

    let current = panels.find((panel) => !panel.hidden);
    const show = (tab, focusTab) => {
      const id = tab.dataset.scenario;
      const next = panels.find((panel) => panel.dataset.panel === id);
      tabs.forEach((item) => {
        const active = item === tab;
        item.setAttribute('aria-selected', String(active));
        item.tabIndex = active ? 0 : -1;
      });
      if (next !== current) {
        unfocus({ quiet: true });
        note.textContent = '';
        swap(current, next);
        current = next;
        announce('scenario', { id });
      }
      if (focusTab) {
        tab.focus();
      }
    };

    tabs.forEach((tab, index) => {
      tab.addEventListener('click', () => show(tab, false));
      tab.addEventListener('keydown', (event) => {
        const next = {
          ArrowRight: tabs[(index + 1) % tabs.length],
          ArrowLeft: tabs[(index - 1 + tabs.length) % tabs.length],
          Home: tabs[0],
          End: tabs[tabs.length - 1],
        }[event.key];
        if (next) {
          event.preventDefault();
          show(next, true);
        }
      });
    });

    stage.addEventListener('click', (event) => {
      const reading = event.target.closest('.reading');
      if (reading) {
        focus(reading);
      }
    });
    selector.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && stage.classList.contains('is-focusing')) {
        const pressed = stage.querySelector('.reading[aria-pressed="true"]');
        unfocus();
        pressed?.focus();
      }
    });
  });

  /*
   * On the homepage the card assembles as you scroll, from the story's own progress, inside
   * its band (65–85%) and held on screen while it does:
   *   65–68% the thoughts gather where it will be     68–71% its outline appears
   *   71–74% the situation, then the feeling          74–77% what's known; the assumption, apart
   *   77–80% another perspective, what matters        80–83% the next step, last, from below
   *   83–85% it settles into the finished card
   * Scrolling back takes it apart again the same way. With reduced motion it's simply there.
   */
  function storyCard(clarity, card, rows, replay) {
    const { CARD } = story;
    const start = CARD.prepare[0];
    const span = CARD.resolve[1] - start;
    const at = (p) => p - start;
    if (story.still || !gsap) {
      replay.hidden = true;
      clarity.dataset.assembled = 'true';
      return;
    }
    clarity.classList.add('is-ready', 'is-built', 'is-story', 'is-instant');
    // Where each fragment starts: off to the side its thoughts wait on, the last from below.
    const FROM = [
      [-0.62, -0.06, -8],
      [0.62, -0.04, 7],
      [-0.6, 0.02, -5],
      [0.7, 0.06, 9],
      [-0.62, 0.04, 6],
      [0.62, 0.02, -7],
      [0, 0.5, 3],
    ];
    const build = () => {
      const width = card.offsetWidth || 600;
      const timeline = gsap.timeline({ paused: true, defaults: { ease: 'none' } });
      timeline.set({}, {}, span);
      timeline.fromTo(
        card,
        { opacity: 0, scale: 0.96, y: 30 },
        {
          opacity: 1,
          scale: 1,
          y: 0,
          duration: CARD.outline[1] - CARD.outline[0],
          ease: 'power2.out',
        },
        at(CARD.outline[0]),
      );
      rows.forEach((row, index) => {
        const [from, to] = CARD.rows[index];
        const [u, v, r] = FROM[index];
        const last = index === rows.length - 1;
        const assume = row.classList.contains('card-row--assume');
        timeline.fromTo(
          row,
          { x: u * width, y: v * 300 + (last ? 80 : 0), rotate: r, scale: 0.8, opacity: 0 },
          {
            x: 0,
            y: 0,
            rotate: assume ? -1.2 : 0,
            scale: 1,
            opacity: 1,
            duration: to - from,
            // What's known lands and stays put; the assumption drifts in and keeps floating.
            ease: last ? 'back.out(1.5)' : assume ? 'sine.out' : 'expo.out',
          },
          at(from),
        );
      });
      // Then everything settles into one clear card.
      timeline.to(
        card,
        { scale: 1.015, duration: (CARD.resolve[1] - CARD.resolve[0]) / 2, ease: 'sine.out' },
        at(CARD.resolve[0]),
      );
      timeline.to(
        card,
        { scale: 1, duration: (CARD.resolve[1] - CARD.resolve[0]) / 2, ease: 'sine.inOut' },
        at(CARD.resolve[0]) + (CARD.resolve[1] - CARD.resolve[0]) / 2,
      );
      return timeline;
    };
    let timeline = build();
    let replaying = null;
    // Held by the pause control before the card had begun: shown finished, still, to read.
    let revealed = false;
    const settled = CARD.resolve[0] + 0.005;

    const show = (p) => {
      if (replaying || revealed) {
        return;
      }
      timeline.progress(clamp(at(p) / span));
      clarity.classList.toggle('is-assembling', p < settled);
      const done = p >= CARD.resolve[1];
      clarity.dataset.assembled = String(done);
      replay.classList.toggle('is-waiting', !done);
    };
    replay.hidden = false;
    story.subscribe(show);
    story.onRefresh(() => {
      const progress = timeline.progress();
      timeline.kill();
      timeline = build();
      timeline.progress(progress);
      show(story.progress);
    });
    // The first state is set without the colours fading in from the finished card.
    requestAnimationFrame(() =>
      requestAnimationFrame(() => clarity.classList.remove('is-instant')),
    );

    // The pause control: a card still to come is shown finished, with nothing moving; one on
    // screen stays as it is. A replay in progress holds too. Let go, it follows the story again.
    story.onHold((paused) => {
      replay.disabled = paused;
      if (paused) {
        replaying?.pause();
        if (story.progress < CARD.outline[0]) {
          revealed = true;
          clarity.classList.add('is-instant');
          timeline.progress(1);
          clarity.classList.remove('is-assembling');
          clarity.dataset.assembled = 'true';
        }
        return;
      }
      replaying?.resume();
      if (revealed) {
        revealed = false;
        show(story.progress);
        requestAnimationFrame(() => clarity.classList.remove('is-instant'));
      }
    });

    // Once it's finished, it can be put together again, in time, without moving the page.
    replay.addEventListener('click', () => {
      if (!moving()) {
        return;
      }
      replaying?.kill();
      clarity.classList.add('is-assembling');
      clarity.dataset.assembled = 'false';
      const local = clamp(at(CARD.outline[0]) / span);
      replaying = gsap.fromTo(
        timeline,
        { progress: local },
        {
          progress: 1,
          duration: 3.4,
          ease: 'none',
          onUpdate() {
            if (timeline.progress() * span + start >= settled) {
              clarity.classList.remove('is-assembling');
            }
          },
          onComplete() {
            replaying = null;
            show(story.progress);
          },
        },
      );
    });
  }

  // The Clarity Card comes out of the thoughts: each section arrives as a loose fragment
  // from somewhere in the field and becomes a row of the card, in order. The assumption is
  // set visibly apart, and the next step settles in last, at the bottom.
  document.querySelectorAll('[data-clarity]').forEach((clarity) => {
    const card = clarity.querySelector('.clarity-card');
    const rows = [...clarity.querySelectorAll('[data-card-row]')];
    const replay = clarity.querySelector('[data-card-replay]');
    if (inStory(clarity)) {
      storyCard(clarity, card, rows, replay);
      return;
    }
    if (!moving() || !('IntersectionObserver' in window)) {
      replay.hidden = true;
      clarity.dataset.assembled = 'true';
      return;
    }
    clarity.classList.add('is-ready');
    replay.hidden = true;

    // Where each fragment starts: scattered around the card, as thoughts are around a moment.
    const SCATTER = [
      [-1.05, -0.5, -9],
      [0.95, -0.36, 7],
      [-0.9, 0.04, -5],
      [1.1, 0.12, 10],
      [-1, 0.42, 6],
      [0.9, 0.5, -7],
      [0, 0.95, 3],
    ];

    const build = () => {
      const width = Math.min(window.innerWidth, 1240);
      const reach = width < 768 ? 0.42 : 0.56;
      const timeline = gsap.timeline({
        paused: true,
        onStart: () => clarity.classList.add('is-built', 'is-assembling'),
        onComplete: () => {
          replay.hidden = false;
          clarity.dataset.assembled = 'true';
        },
      });
      // The card's outline appears first, waiting for what will fill it.
      timeline.fromTo(
        card,
        { opacity: 0, scale: 0.96, y: 30 },
        { opacity: 1, scale: 1, y: 0, duration: 0.5, ease: 'power3.out' },
      );
      // Each section arrives from somewhere in the field, a dark fragment like the thoughts.
      rows.forEach((row, index) => {
        const [u, v, r] = SCATTER[index];
        const last = index === rows.length - 1;
        timeline.fromTo(
          row,
          {
            x: u * width * reach,
            y: v * 420 + (last ? 160 : 0),
            rotate: r,
            scale: 0.8,
            opacity: 0,
          },
          {
            x: 0,
            y: 0,
            rotate: 0,
            scale: 1,
            opacity: 1,
            duration: last ? 1 : 0.8,
            ease: last ? 'back.out(1.5)' : 'expo.out',
            clearProps: 'transform,opacity',
          },
          index === 0 ? '-=0.2' : '-=0.48',
        );
        // The assumption lands, and then steps aside from what's known.
        if (row.classList.contains('card-row--assume')) {
          timeline.fromTo(
            row,
            { x: -12 },
            { x: 0, duration: 0.6, ease: 'elastic.out(1, 0.5)', clearProps: 'transform' },
            '-=0.35',
          );
        }
      });
      // Then everything settles into one clear card.
      timeline
        .add(() => clarity.classList.remove('is-assembling'), '+=0.15')
        .to({}, { duration: 0.9 });
      return timeline;
    };

    let timeline = null;
    const play = () => {
      timeline?.kill();
      clarity.classList.remove('is-assembling');
      gsap.set(rows, { clearProps: 'all' });
      timeline = build();
      clarity.dataset.assembled = 'false';
      // Held by the pause control, it's simply there, finished, with nothing moving.
      if (root.classList.contains('motion-paused')) {
        timeline.progress(1);
        return;
      }
      timeline.play(0);
    };

    const watch = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          watch.disconnect();
          play();
        }
      },
      { threshold: 0.3 },
    );
    watch.observe(clarity);

    // The pause control holds an assembly where it is, and lets it go on from there.
    window.addEventListener('nobodygetsme:motion', (event) => {
      const paused = Boolean(event.detail?.paused);
      replay.disabled = paused;
      if (paused) {
        timeline?.pause();
      } else if (timeline && timeline.progress() < 1) {
        timeline.resume();
      }
    });

    // The button stays put while the card assembles again, so focus never falls away.
    replay.addEventListener('click', () => play());
  });

  // The one-minute pause: sixty ticks around a dial, filled as the seconds pass. No sound,
  // no instructions; start, pause and reset are yours.
  document.querySelectorAll('[data-timer]').forEach((timer) => {
    const time = timer.querySelector('[data-timer-time]');
    const ring = timer.querySelector('[data-timer-progress]');
    const ticks = [...timer.querySelectorAll('[data-tick]')];
    const status = timer.querySelector('[data-timer-status]');
    const startButton = timer.querySelector('[data-timer-start]');
    const pauseButton = timer.querySelector('[data-timer-pause]');
    const resetButton = timer.querySelector('[data-timer-reset]');
    const DURATION = 60000;
    const circumference = 2 * Math.PI * 96;
    const idle = status.textContent;
    let remaining = DURATION;
    let lastTick = 0;
    let frame = 0;

    const draw = () => {
      const seconds = Math.ceil(remaining / 1000);
      time.textContent = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
      const elapsed = (DURATION - remaining) / 1000;
      ring.style.strokeDasharray = String(circumference);
      ring.style.strokeDashoffset = String(circumference * (1 - elapsed / 60));
      const done = Math.floor(elapsed);
      ticks.forEach((tick, index) => {
        tick.classList.toggle('is-done', index < done);
        tick.classList.toggle('is-now', Boolean(frame) && index === done);
      });
    };
    const tick = () => {
      const now = performance.now();
      remaining = Math.max(0, remaining - (now - lastTick));
      lastTick = now;
      if (remaining === 0) {
        frame = 0;
        draw();
        startButton.textContent = 'Start again';
        startButton.disabled = false;
        if (document.activeElement === pauseButton) {
          startButton.focus({ preventScroll: true });
        }
        pauseButton.disabled = true;
        timer.classList.remove('is-running');
        timer.classList.add('is-finished');
        status.textContent = 'That was a minute. Take whatever you need from here.';
        return;
      }
      frame = requestAnimationFrame(tick);
      draw();
    };
    const start = () => {
      if (remaining === 0) {
        remaining = DURATION;
      }
      lastTick = performance.now();
      frame = requestAnimationFrame(tick);
      const hadFocus = document.activeElement === startButton;
      pauseButton.disabled = false;
      if (hadFocus) {
        pauseButton.focus({ preventScroll: true });
      }
      startButton.disabled = true;
      timer.classList.add('is-running');
      timer.classList.remove('is-finished');
      status.textContent = 'Let the minute pass.';
    };
    const pause = () => {
      if (!frame) {
        return;
      }
      cancelAnimationFrame(frame);
      frame = 0;
      draw();
      startButton.textContent = 'Resume';
      startButton.disabled = false;
      if (document.activeElement === pauseButton) {
        startButton.focus({ preventScroll: true });
      }
      pauseButton.disabled = true;
      timer.classList.remove('is-running');
      status.textContent = 'Paused.';
    };
    const reset = () => {
      cancelAnimationFrame(frame);
      frame = 0;
      remaining = DURATION;
      startButton.textContent = 'Start';
      startButton.disabled = false;
      if (document.activeElement === pauseButton) {
        startButton.focus({ preventScroll: true });
      }
      pauseButton.disabled = true;
      timer.classList.remove('is-running', 'is-finished');
      status.textContent = idle;
      draw();
    };

    startButton.addEventListener('click', start);
    pauseButton.addEventListener('click', pause);
    resetButton.addEventListener('click', reset);
    draw();
  });

  // FAQ: one answer opens at a time only if you open it; nothing opens by itself.
  document.querySelectorAll('.faq__item').forEach((item) => {
    const question = item.querySelector('.faq__q');
    const answer = item.querySelector('.faq__a');
    question.setAttribute('aria-expanded', 'false');
    answer.inert = true;
    question.addEventListener('click', () => {
      const open = question.getAttribute('aria-expanded') !== 'true';
      question.setAttribute('aria-expanded', String(open));
      item.classList.toggle('is-open', open);
      answer.inert = !open;
    });
  });

  // Journal: filter by category and search titles, descriptions and headings.
  const journal = document.querySelector('[data-journal]');
  if (journal) {
    const filters = [...journal.querySelectorAll('[data-filter]')];
    const search = journal.querySelector('[data-search-input]');
    const articles = [...journal.querySelectorAll('[data-list] [data-article]')];
    const empty = journal.querySelector('[data-empty]');
    const count = journal.querySelector('[data-count-status]');
    let category = 'all';
    // Phones type straight apostrophes; the articles use curly ones.
    const plain = (text) => text.toLowerCase().replace(/[\u2018\u2019]/g, "'");
    const index = new Map(articles.map((article) => [article, plain(article.dataset.search)]));

    const apply = () => {
      const words = plain(search.value).split(/\s+/).filter(Boolean);
      let shown = 0;
      for (const article of articles) {
        const match =
          (category === 'all' || article.dataset.category === category) &&
          words.every((word) => index.get(article).includes(word));
        article.hidden = !match;
        shown += match ? 1 : 0;
      }
      empty.hidden = shown > 0;
      if (count) {
        count.textContent =
          shown === articles.length
            ? ''
            : `${shown} ${shown === 1 ? 'article' : 'articles'} shown.`;
      }
    };
    const choose = (value, { updateHash = true } = {}) => {
      category = filters.some((filter) => filter.dataset.filter === value) ? value : 'all';
      filters.forEach((filter) => {
        filter.setAttribute('aria-pressed', String(filter.dataset.filter === category));
      });
      if (updateHash) {
        history.replaceState(null, '', category === 'all' ? location.pathname : `#${category}`);
      }
      apply();
    };

    filters.forEach((filter) => {
      filter.addEventListener('click', () => choose(filter.dataset.filter));
    });
    search.addEventListener('input', apply);
    // Only its own hashes choose a category; others (like the skip link's) leave it alone.
    const fromHash = () => {
      const value = location.hash.slice(1) || 'all';
      if (value === 'all' || filters.some((filter) => filter.dataset.filter === value)) {
        choose(value, { updateHash: false });
      }
    };
    window.addEventListener('hashchange', fromHash);
    if (location.hash) {
      fromHash();
    }
  }

  // Sequences that tell part of the story, only where they mean something. On the homepage
  // they're reached by the story itself (their marks), the same both ways; elsewhere, as they
  // come into view.
  const storyReveals = [...document.querySelectorAll('[data-reveal][data-story-mark]')].filter(
    (element) => inStory(element),
  );
  if (storyReveals.length) {
    // Each rises in as it comes up from the bottom of the screen. Held by the pause control,
    // they're all simply there to read, with nothing moving.
    const show = (p) => {
      const marks = story.marks;
      for (const element of storyReveals) {
        const mark = marks[element.dataset.storyMark];
        element.classList.toggle('is-in', story.still || story.paused || !mark || p >= mark.at);
      }
    };
    story.subscribe(show);
    story.onRefresh(() => show(story.progress));
    story.onHold(() => show(story.progress));
  }
  const reveals = [...document.querySelectorAll('[data-reveal]')].filter(
    (element) => !storyReveals.includes(element),
  );
  if (reveals.length) {
    const watch = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            watch.unobserve(entry.target);
            entry.target.classList.add('is-in');
          }
        }
      },
      { threshold: 0.2, rootMargin: '0px 0px -8% 0px' },
    );
    reveals.forEach((element) => {
      const step = Number(element.dataset.reveal) || 0;
      element.style.transitionDelay = `${step * 90}ms`;
      watch.observe(element);
    });
  }

  // Staged product demonstrations (How It Works): each piece arrives in turn when the
  // demonstration comes into view, with a typing indicator before the guide answers.
  document.querySelectorAll('[data-stage]').forEach((stage) => {
    const items = [...stage.querySelectorAll('[data-stage-item]')];
    const play = () => {
      items.forEach((item, index) => {
        item.style.transitionDelay = reduceMotion.matches ? '0ms' : `${index * 420}ms`;
      });
      stage.classList.add('is-played');
      stage.querySelectorAll('[data-stage-typing]').forEach((typing) => {
        const index = items.indexOf(typing);
        if (reduceMotion.matches) {
          typing.hidden = true;
        } else {
          setTimeout(() => (typing.hidden = true), (index + 1) * 420 + 200);
        }
      });
    };
    if (!('IntersectionObserver' in window) || reduceMotion.matches) {
      play();
      return;
    }
    const watch = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          watch.disconnect();
          play();
        }
      },
      { threshold: 0.35 },
    );
    watch.observe(stage);
  });

  // The example call: each side's words come up as they're said, the voice moves with
  // whoever is talking, a pause hands the turn over, and the call ends in a Clarity Card. Its
  // clock only runs while the call is on screen, the tab is open and motion isn't held, so
  // nothing is missed. With reduced motion, or without an observer, it's the whole call, ended.
  document.querySelectorAll('[data-call]').forEach((call) => {
    const lines = [...call.querySelectorAll('[data-call-line]')];
    const rows = [...call.querySelectorAll('[data-call-row]')];
    const cardState = call.querySelector('[data-call-card-state]');
    const status = call.querySelector('[data-call-status]');
    const time = call.querySelector('[data-call-time]');
    const replay = call.querySelector('[data-call-replay]');
    const WORD = 0.26;
    const TURN = 0.9;
    const CARD = 1.1;

    // The script, in seconds: when each line starts and how long it's spoken for.
    let at = 0.6;
    const script = lines.map((line) => {
      const p = line.querySelector('p');
      const words = p.textContent.trim().split(/\s+/);
      p.innerHTML = '';
      const spans = words.map((word, index) => {
        const span = document.createElement('span');
        span.className = 'call-word';
        span.textContent = word;
        p.append(span, index < words.length - 1 ? ' ' : '');
        return span;
      });
      const entry = { line, spans, from: at, to: at + words.length * WORD };
      at = entry.to + TURN;
      return entry;
    });
    const ended = at - TURN + 0.5;
    const total = ended + CARD;

    const clock = (seconds) => {
      const whole = Math.floor(seconds);
      return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}`;
    };

    const render = (t) => {
      let speaker = 'none';
      for (const { line, spans, from, to } of script) {
        line.classList.toggle('is-on', t >= from);
        line.classList.toggle('is-current', t >= from && t < to + TURN);
        const said = Math.ceil(((t - from) / (to - from)) * spans.length);
        spans.forEach((span, index) => span.classList.toggle('is-said', index < said));
        if (t >= from && t < to) {
          speaker = line.dataset.callLine;
        }
      }
      // The card fills in as the talk goes: each row once the line it comes from is said.
      for (const row of rows) {
        row.classList.toggle('is-in', t >= script[Number(row.dataset.callRow)].to);
      }
      const over = t >= ended;
      call.dataset.speaker = over ? 'ended' : speaker;
      call.classList.toggle('is-ended', over);
      call.classList.toggle('is-carded', t >= ended + 0.2);
      cardState.textContent = t >= ended + 0.2 ? 'Ready' : 'Filling in';
      time.textContent = clock(Math.min(t, ended));
      status.textContent = over
        ? 'Call ended'
        : speaker === 'guide'
          ? 'Speaking'
          : speaker === 'you'
            ? 'Listening'
            : 'On a call';
    };

    if (reduceMotion.matches || !('IntersectionObserver' in window)) {
      render(total);
      return;
    }
    call.classList.add('is-live');
    replay.hidden = false;
    replay.classList.add('is-waiting');
    replay.disabled = true;
    render(0);

    let t = 0;
    let seen = false;
    let started = false;
    let frame = 0;
    let last = 0;
    const running = () =>
      seen && !document.hidden && !root.classList.contains('motion-paused') && t < total;
    const tick = (now) => {
      frame = 0;
      t = Math.min(total, t + Math.min(0.1, (now - last) / 1000));
      last = now;
      render(t);
      if (t >= total) {
        replay.classList.remove('is-waiting');
        replay.disabled = false;
        call.dataset.played = 'true';
        track('demo_completion', { demo: 'voice-call' });
        return;
      }
      if (running()) {
        frame = requestAnimationFrame(tick);
      }
    };
    const go = () => {
      if (!frame && running()) {
        if (!started) {
          started = true;
          track('demo_start', { demo: 'voice-call' });
        }
        last = performance.now();
        frame = requestAnimationFrame(tick);
      }
    };
    const stop = () => {
      cancelAnimationFrame(frame);
      frame = 0;
    };
    new IntersectionObserver(
      ([entry]) => {
        // Seen once most of the screen is: an observer says "intersecting" from the first pixel.
        seen = entry.intersectionRatio >= 0.44;
        call.classList.toggle('is-away', !entry.isIntersecting);
        if (seen) {
          go();
        } else {
          stop();
        }
      },
      { threshold: [0, 0.45] },
    ).observe(call.querySelector('.call__screen'));
    document.addEventListener('visibilitychange', () => (document.hidden ? stop() : go()));
    window.addEventListener('nobodygetsme:motion', (event) =>
      event.detail?.paused ? stop() : go(),
    );
    reduceMotion.addEventListener('change', (query) => {
      if (query.matches) {
        stop();
        t = total;
        render(t);
      }
    });
    replay.addEventListener('click', () => {
      replay.classList.add('is-waiting');
      replay.disabled = true;
      call.dataset.played = 'false';
      started = false;
      t = 0;
      render(0);
      // On a phone the button is below the card: bring the call back into view to play.
      const screen = call.querySelector('.call__screen').getBoundingClientRect();
      const shown = Math.min(screen.bottom, window.innerHeight) - Math.max(screen.top, 0);
      if (shown < screen.height * 0.45) {
        call
          .querySelector('.call__screen')
          .scrollIntoView({ block: 'center', behavior: reduceMotion.matches ? 'auto' : 'smooth' });
      }
      go();
    });
  });

  // Scroll-driven sequences, with GSAP ScrollTrigger where the page loads it.
  const scrollDriven = gsap && ScrollTrigger && !reduceMotion.matches;

  // The process: one path that fills as you read down it. Each stage lights as you reach it,
  // and its small demonstration plays: the tangle separates, the thought turns over, the
  // next step you choose lights up.
  // On the homepage it follows the story's progress, like everything else there.
  document.querySelectorAll('[data-process]').forEach((process) => {
    const steps = [...process.querySelectorAll('[data-process-step]')];
    if (!inStory(process) || story.still) {
      steps.forEach((step) => {
        step.classList.add('is-on');
        step.style.setProperty('--seg', '1');
      });
      return;
    }
    process.classList.add('is-scrolling');
    const show = (p) => {
      const marks = story.marks;
      steps.forEach((step, index) => {
        const mark = marks[`step-${index}`];
        const next = marks[`step-${index + 1}`];
        step.classList.toggle('is-on', !mark || p >= mark.at);
        if (mark && next) {
          const fill = clamp((p - mark.end) / Math.max(0.001, next.at - mark.end));
          step.style.setProperty('--seg', fill.toFixed(3));
        }
      });
    };
    story.subscribe(show);
    story.onRefresh(() => show(story.progress));
  });

  // The hero's call, on a loop while it's on screen: each line's words are said one by one, the
  // light around the mark breathes while the guide speaks, the thoughts the person came in with
  // go into the call as they're said, and the call ends on its card. Its clock only runs while
  // the hero is on screen, the tab is open and motion isn't held. With reduced motion it's the
  // guide's first line, still.
  document.querySelectorAll('[data-hero-call]').forEach((heroCall) => {
    const line = heroCall.querySelector('[data-hc-line]');
    const status = heroCall.querySelector('[data-hc-status]');
    const time = heroCall.querySelector('[data-hc-time]');
    const thoughts = [...heroCall.querySelectorAll('.hero-call__thought')];
    if (reduceMotion.matches || !('IntersectionObserver' in window)) {
      return;
    }
    const LINES = [
      ['guide', 'Hi. What’s on your mind? Take your time.'],
      ['you', 'I keep replaying something I said at work today.'],
      [
        'guide',
        'That sounds like it’s stayed with you. What do you know for sure about how it landed?',
      ],
      ['you', 'Honestly? Nobody said anything about it.'],
      ['guide', 'So that part might be a guess. Shall I make your card?'],
    ];
    // Which thoughts go into the call once each line has been said.
    const INTO = { 1: [0, 2], 3: [1, 3] };
    const WORD = { guide: 300, you: 250 };
    const BREATH = 1300;
    const CARD = 4200;
    // The script as a timeline: when each line starts, and how long it takes to say.
    let at = 600;
    const script = LINES.map(([who, text]) => {
      const words = text.split(' ');
      const start = at;
      at += words.length * WORD[who] + BREATH;
      return { who, words, start, said: start + words.length * WORD[who] };
    });
    const carded = at;
    const length = at + CARD;

    let shown = { index: -1, count: -1, card: false, into: -1 };
    const draw = (t) => {
      let index = 0;
      script.forEach((part, i) => {
        if (t >= part.start) {
          index = i;
        }
      });
      const part = script[index];
      const count = Math.min(part.words.length, Math.floor((t - part.start) / WORD[part.who]) + 1);
      if (index !== shown.index) {
        line.innerHTML = part.words.map((word) => `<span>${word}</span>`).join(' ');
        status.textContent = part.who === 'guide' ? 'Speaking' : 'Listening';
        heroCall.classList.toggle('is-speaking', part.who === 'guide');
        heroCall.classList.toggle('is-you', part.who === 'you');
      }
      if (index !== shown.index || count !== shown.count) {
        [...line.children].forEach((word, i) => word.classList.toggle('is-said', i < count));
      }
      // A thought goes in once the line that says it is done.
      let into = -1;
      script.forEach((step, i) => {
        if (INTO[i] && t >= step.said) {
          into = i;
        }
      });
      if (into !== shown.into) {
        const gone = new Set(
          Object.entries(INTO)
            .filter(([i]) => Number(i) <= into)
            .flatMap(([, list]) => list),
        );
        thoughts.forEach((thought, i) => thought.classList.toggle('is-in', gone.has(i)));
      }
      const card = t >= carded;
      if (card !== shown.card) {
        heroCall.classList.toggle('is-carded', card);
      }
      const seconds = 4 + Math.floor(t / 1000);
      time.textContent = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
      shown = { index, count, card, into };
    };

    let clock = 0;
    let last = 0;
    let frame = 0;
    let seen = false;
    const tick = (now) => {
      clock = (clock + Math.min(250, now - last)) % length;
      last = now;
      draw(clock);
      frame = requestAnimationFrame(tick);
    };
    const run = () => {
      const on = seen && !document.hidden && !root.classList.contains('motion-paused');
      if (on && !frame) {
        last = performance.now();
        frame = requestAnimationFrame(tick);
      } else if (!on && frame) {
        cancelAnimationFrame(frame);
        frame = 0;
      }
    };
    new IntersectionObserver(([entry]) => {
      seen = entry.isIntersecting;
      run();
    }).observe(heroCall);
    document.addEventListener('visibilitychange', run);
    window.addEventListener('nobodygetsme:motion', run);
    draw(0);
  });

  // A session, in the phone: as each step is reached the phone shows its screen and the step
  // beside it lights; the earlier screens step back behind it. It follows the story's progress,
  // through the steps' marks, the same both ways. With reduced motion, or without the story,
  // the phone shows the Clarity Card and every step reads.
  document.querySelectorAll('[data-session]').forEach((sessionBlock) => {
    const steps = [...sessionBlock.querySelectorAll('[data-session-step]')];
    const screens = [...sessionBlock.querySelectorAll('[data-screen]')];
    const CARD_SCREEN = 4;
    const showScreen = (index) => {
      screens.forEach((screen, i) => {
        screen.toggleAttribute('data-active', i === index);
        screen.classList.toggle('is-past', i < index);
      });
      sessionBlock.dataset.step = String(index);
    };
    if (!inStory(sessionBlock) || story.still) {
      steps.forEach((step) => step.classList.add('is-on'));
      showScreen(CARD_SCREEN);
      return;
    }
    // Where a step counts as reached: as its top passes the middle of the screen beside the
    // phone, or, on narrower screens where the step is read under the phone, as it comes
    // into the room below it.
    const beside = window.matchMedia('(min-width: 1024px)');
    const setLines = () => {
      steps.forEach((step) => {
        step.dataset.storyLine = beside.matches ? '0.5' : '0.8';
      });
    };
    setLines();
    beside.addEventListener?.('change', () => {
      setLines();
      window.ScrollTrigger?.refresh();
    });
    let current = -1;
    const show = (p) => {
      const marks = story.marks;
      let index = 0;
      steps.forEach((step, i) => {
        const mark = marks[`session-${i}`];
        if (mark && p >= mark.at) {
          index = i;
        }
      });
      if (index === current) {
        return;
      }
      current = index;
      steps.forEach((step, i) => step.classList.toggle('is-on', i === index));
      showScreen(index);
    };
    story.subscribe(show);
    story.onRefresh(() => show(story.progress));
  });

  // Vision: one event, and the four stories it can turn into, spreading out as you scroll.
  // The pause control holds them where they are; they ease on from there when it's let go.
  document.querySelectorAll('[data-stories]').forEach((stories) => {
    if (!scrollDriven) {
      return;
    }
    const spread = gsap.from(stories.querySelectorAll('li'), {
      y: (index) => -80 * (index + 1),
      z: (index) => -180 * (index + 1),
      rotateX: 34,
      ease: 'none',
      stagger: 0.08,
      paused: true,
    });
    const follow = (progress) => {
      if (!root.classList.contains('motion-paused')) {
        gsap.to(spread, { progress, duration: 0.6, ease: 'power3.out', overwrite: true });
      }
    };
    const trigger = ScrollTrigger.create({
      trigger: stories,
      start: 'top 85%',
      end: 'center 62%',
      onUpdate: (self) => follow(self.progress),
      onRefresh: (self) => spread.progress(self.progress),
    });
    window.addEventListener('nobodygetsme:motion', (event) => {
      if (event.detail?.paused) {
        gsap.killTweensOf(spread);
        // Not on screen yet: shown spread out, still, so nothing is left stacked up.
        const box = stories.getBoundingClientRect();
        if (box.top > window.innerHeight || box.bottom < 0) {
          spread.progress(1);
        }
      } else {
        follow(trigger.progress);
      }
    });
  });
  // Content above the process can grow (the sorting demo, a longer situation), so its scroll
  // positions are measured again whenever the page changes height.
  if (scrollDriven && 'ResizeObserver' in window) {
    let pending = 0;
    let height = 0;
    new ResizeObserver(([entry]) => {
      const next = Math.round(entry.contentRect.height);
      if (next === height) {
        return;
      }
      height = next;
      clearTimeout(pending);
      pending = setTimeout(() => ScrollTrigger.refresh(), 200);
    }).observe(document.querySelector('main'));
  }

  // Small looping animations (the floating thoughts, the typing dots) rest while off screen.
  if ('IntersectionObserver' in window) {
    const away = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        entry.target.classList.toggle('is-away', !entry.isIntersecting);
      }
    });
    document
      .querySelectorAll('[data-fact-demo], [data-process], [data-stage]')
      .forEach((element) => away.observe(element));
  }

  // Reduced motion turned on while the page is open: everything holds where it is (the same
  // `motion-paused` state every animation listens for), and moves again if it's turned off.
  reduceMotion.addEventListener('change', (query) => {
    root.classList.toggle('motion-paused', query.matches);
    window.dispatchEvent(
      new CustomEvent('nobodygetsme:motion', { detail: { paused: query.matches } }),
    );
  });
})();

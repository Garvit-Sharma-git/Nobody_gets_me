// The landing page's small jobs: point every sign-up and log-in link into the app, firm up the
// glass nav once the page scrolls, fade things in as they come into view, and run the page's
// playful parts: the pile of theories in the hero (matter.min.js does the physics), the scroll
// scene that sorts a hundred theories, the example Clarity Cards, the tiles and the call.
// There's no way into the app from here except signing up or logging in.

(() => {
  // Links into the app. While previewing locally, they go to the app's dev server instead.
  const local = ['localhost', '127.0.0.1'].includes(location.hostname);
  const appUrl = local
    ? 'http://localhost:8081'
    : (document.querySelector('meta[name="app-url"]')?.content ?? '').replace(/\/+$/, '');
  document.querySelectorAll('[data-app-link]').forEach((link) => {
    link.href = appUrl + (link.dataset.path ?? '');
  });

  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

  // The phone apps aren't out yet: a store badge says so, calmly, and points to the browser.
  const toast = document.getElementById('toast');
  let toastTimer = 0;
  document.querySelectorAll('[data-soon]').forEach((button) => {
    button.addEventListener('click', () => {
      if (!toast) {
        return;
      }
      toast.innerHTML = '';
      toast.append(`The ${button.dataset.soon} app is on its way. For now, `);
      const link = document.createElement('a');
      link.href = appUrl + '/auth/age';
      link.textContent = 'use it in your browser';
      toast.append(link);
      toast.classList.add('show');
      clearTimeout(toastTimer);
      toastTimer = setTimeout(() => toast.classList.remove('show'), 4200);
    });
  });

  const nav = document.getElementById('nav');
  const onScroll = () => nav?.classList.toggle('scrolled', window.scrollY > 8);
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  // Each line fades up once, as it first comes into view.
  const reveal = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('in');
          reveal.unobserve(entry.target);
        }
      });
    },
    { rootMargin: '0px 0px -8% 0px' },
  );
  document.querySelectorAll('[data-reveal]').forEach((element) => reveal.observe(element));

  // The demo: three everyday situations, each played as a short thread that becomes a Clarity
  // Card. Scripted, so nothing a visitor types is ever read or sent.
  const CASES = [
    {
      name: 'Sam',
      thread: [
        [
          'you',
          'hey! are we still on for friday? i was thinking that new taco place, then maybe a movie after if you’re up for it',
        ],
        ['meta', 'Read 9:41 PM'],
        ['them', 'k.'],
      ],
      title: 'A short reply',
      know: 'You sent a long message. Sam replied “k.”',
      guess: ['They’re annoyed with me', 'Guessing their thoughts'],
      other: 'One possibility is they were busy and answered quickly.',
      steps: ['Ask', 'Wait', 'Let it go'],
    },
    {
      name: 'Jordan',
      thread: [
        ['you', 'see you at 7!'],
        ['meta', 'Delivered'],
        ['them', 'so sorry, something came up. can’t make it tonight'],
      ],
      title: 'A cancelled plan',
      know: 'Jordan cancelled an hour before and said something came up.',
      guess: ['They don’t really want to see me', 'Taking it personally'],
      other: 'One possibility is something really did come up. Asking could tell you more.',
      steps: ['Ask', 'Say how it felt', 'Wait'],
    },
    {
      name: 'Alex',
      thread: [
        ['them', 'last night was so fun'],
        ['them', 'we should hang out again sometime'],
        ['you', 'yes! for sure'],
        ['meta', 'Read · 2 days ago'],
      ],
      title: 'Warm, then quiet',
      know: 'Alex said it was fun and suggested meeting again. No plan yet.',
      guess: ['They were just being polite', 'Guessing their thoughts'],
      other: 'One possibility is they’re waiting for you to suggest a time.',
      steps: ['Ask', 'Wait', 'Let it go'],
    },
  ];
  const demoThread = document.getElementById('demo-thread');
  const demoCard = document.getElementById('demo-card');
  const demoName = document.getElementById('demo-name');
  const demoTitle = document.getElementById('demo-title-line');
  const demoTabs = [...document.querySelectorAll('.demo-tab')];
  let demoTimers = [];
  let demoStarted = false;

  const make = (tag, className, text) => {
    const element = document.createElement(tag);
    if (className) {
      element.className = className;
    }
    if (text !== undefined) {
      element.textContent = text;
    }
    return element;
  };
  const cardRow = (label, build) => {
    const row = make('div', 'card-row');
    row.append(make('p', 'card-label', label));
    build(row);
    return row;
  };

  const playCase = (index) => {
    if (!demoThread || !demoCard || !demoName || !demoTitle) {
      return;
    }
    demoTimers.forEach(clearTimeout);
    demoTimers = [];
    const story = CASES[index];
    demoTabs.forEach((tab, i) => tab.setAttribute('aria-selected', String(i === index)));
    demoName.textContent = story.name;
    demoTitle.textContent = story.title;
    demoThread.replaceChildren();
    demoCard.replaceChildren();

    const steps = [];
    for (const [who, words] of story.thread) {
      if (who === 'them') {
        steps.push({ element: make('div', 'typing', ''), pause: 900, typing: true });
      }
      steps.push({
        element: make('p', who === 'meta' ? 'msg-meta' : `msg msg-${who}`, words),
        pause: who === 'meta' ? 500 : 700,
      });
    }
    const rows = [
      cardRow('What you know', (row) => row.append(make('p', 'card-text', story.know))),
      cardRow('What you might be guessing', (row) => {
        const text = make('p', 'card-text', story.guess[0]);
        text.append(make('span', 'habit', story.guess[1]));
        row.append(text);
      }),
      cardRow('Another way to see it', (row) => row.append(make('p', 'card-text', story.other))),
      cardRow('Your next step · your call', (row) => {
        const options = make('div', 'card-steps');
        story.steps.forEach((step) => options.append(make('span', '', step)));
        row.append(options);
      }),
    ];
    rows.forEach((row) => demoCard.append(row));

    // With reduced motion, everything is simply there.
    if (reduceMotion.matches) {
      steps
        .filter((step) => !step.typing)
        .forEach((step) => {
          step.element.classList.add('in');
          demoThread.append(step.element);
        });
      rows.forEach((row) => row.classList.add('in'));
      return;
    }

    let at = 300;
    for (const step of steps) {
      demoTimers.push(
        setTimeout(() => {
          demoThread.querySelector('.typing')?.remove();
          if (step.typing) {
            step.element.append(make('i'), make('i'), make('i'));
          }
          demoThread.append(step.element);
          requestAnimationFrame(() => step.element.classList.add('in'));
        }, at),
      );
      at += step.pause;
    }
    at += 400;
    rows.forEach((row) => {
      demoTimers.push(setTimeout(() => row.classList.add('in'), at));
      at += 650;
    });
  };

  demoTabs.forEach((tab, index) =>
    tab.addEventListener('click', () => {
      demoStarted = true;
      playCase(index);
    }),
  );
  const demoSection = document.getElementById('demo');
  if (demoSection) {
    new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting && !demoStarted) {
          demoStarted = true;
          playCase(0);
        }
      },
      { threshold: 0.35 },
    ).observe(demoSection);
  }

  // The call: a short, scripted call plays on the phone while it's on screen. Captions appear word
  // by word as they're said, the wave moves with whoever is talking, and it ends at the card.
  const phone = document.getElementById('phone');
  const wave = document.getElementById('voice-wave');
  const captionWho = document.getElementById('caption-who');
  const captionLine = document.getElementById('caption-line');
  const callStatus = document.getElementById('call-status');
  const callTime = document.getElementById('call-time');
  if (phone && wave && captionWho && captionLine && callStatus && callTime) {
    const LINES = [
      ['guide', 'What’s on your mind?'],
      ['you', 'They took hours to reply, and then just said ok.'],
      [
        'guide',
        'That sounds unsettling. What do you know for sure, and what might you be filling in?',
      ],
      ['you', 'I know they replied. I’m guessing they’re upset with me.'],
      ['guide', 'That makes sense. Whenever you’re ready, I can put this on a Clarity Card.'],
      ['you', 'Yes, please.'],
    ];
    const bars = Array.from({ length: 26 }, () => {
      const bar = document.createElement('i');
      wave.append(bar);
      return bar;
    });
    const levels = new Float32Array(bars.length);
    let talking = false;
    let callVisible = false;
    let callTimers = [];
    let waveFrame = 0;
    let seconds = 228;
    let clock = 0;
    let hungUp = false;

    const showTime = () => {
      const minutes = String(Math.floor(seconds / 60)).padStart(2, '0');
      callTime.textContent = `${minutes}:${String(seconds % 60).padStart(2, '0')}`;
    };
    const waveLoop = (time) => {
      bars.forEach((bar, index) => {
        // A voice-like shape: louder in the middle, with a slow swell and quick flutter.
        const middle = 1 - Math.abs(index - bars.length / 2) / (bars.length / 2);
        const target = talking
          ? (0.25 +
              0.75 * Math.abs(Math.sin(time / 210 + index * 0.9) * Math.sin(time / 530 + index))) *
            (0.35 + middle * 0.65)
          : 0;
        levels[index] += (target - levels[index]) * 0.22;
        bar.style.setProperty('--level', levels[index].toFixed(3));
      });
      waveFrame = requestAnimationFrame(waveLoop);
    };

    const say = (index) => {
      if (index >= LINES.length) {
        talking = false;
        hungUp = true;
        phone.classList.add('ready');
        callStatus.textContent = 'Call ended';
        callTimers.push(setTimeout(() => say(0), 4200));
        return;
      }
      if (index === 0) {
        hungUp = false;
        phone.classList.remove('ready');
        seconds = 228;
        showTime();
      }
      const [who, line] = LINES[index];
      phone.classList.toggle('you', who === 'you');
      callStatus.textContent = who === 'you' ? 'Listening' : 'Speaking';
      captionWho.textContent = who === 'you' ? 'You' : 'Calm voice';
      const words = line.split(' ').map((word) => {
        const span = document.createElement('span');
        span.className = 'word';
        span.textContent = `${word} `;
        return span;
      });
      captionLine.replaceChildren(...words);
      talking = true;
      words.forEach((word, i) =>
        callTimers.push(setTimeout(() => word.classList.add('said'), 260 + i * 300)),
      );
      const done = 260 + words.length * 300 + 300;
      // A pause ends the turn, as on a real call.
      callTimers.push(setTimeout(() => (talking = false), done));
      callTimers.push(setTimeout(() => say(index + 1), done + 1300));
    };

    const runCall = () => {
      const run = callVisible && !document.hidden && !reduceMotion.matches;
      if (run && !waveFrame) {
        waveFrame = requestAnimationFrame(waveLoop);
        clock = setInterval(() => {
          if (!hungUp) {
            seconds += 1;
            showTime();
          }
        }, 1000);
        say(0);
      } else if (!run && waveFrame) {
        cancelAnimationFrame(waveFrame);
        waveFrame = 0;
        clearInterval(clock);
        callTimers.forEach(clearTimeout);
        callTimers = [];
      }
      if (reduceMotion.matches) {
        // Still: the call's last moment, with the card ready.
        captionWho.textContent = 'Calm voice';
        captionLine.textContent = LINES[4][1];
        phone.classList.add('ready');
        showTime();
      }
    };
    new IntersectionObserver(([entry]) => {
      callVisible = entry.isIntersecting;
      runCall();
    }).observe(phone);
    document.addEventListener('visibilitychange', runCall);
  }

  // Anything marked to play does so only while it's on screen.
  const play = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      entry.target.classList.toggle('playing', entry.isIntersecting);
    });
  });
  document.querySelectorAll('[data-play]').forEach((element) => play.observe(element));

  // What someone might come up with after a one-letter reply. Exactly a hundred: worried ones,
  // hopeful ones and perfectly boring ones, because any of them could be true.
  const THEORIES = `are they mad?|was it my text?|too many questions?|did i say too much?|they’re busy
they’re driving|phone at 2%|are we ok?|was that a joke?|they hate tacos|they hate movies|bad day?|in a meeting
at the gym|it’s a good k|it’s a bad k|why the period?|the period!!|they always say k|do they always say k?
should i say sorry?|sorry for what?|did sam tell them?|they saw my story|they’re with friends|they fell asleep
one thumb typing|autocorrect|they’re tired|i’m tired|is friday off?|is friday on?|too keen?|not keen enough?
wrong chat?|meant “ok!!”|they’re cooking|on the train|no signal|they’re shy|they’re annoyed|at me?|at work?
is it the movie?|i overthought it|or did i?|they need space|did i forget something?|was it tuesday?
what happened tuesday?|their mom called|they’re at dinner|quick reply|cold reply|just a reply|new phone?
they’ll text later|they won’t|they might|ask again?|don’t ask again|send a meme?|not a meme|double text?
never double text|call them?|who calls?|they’re gaming|laundry day|it’s 9:41 pm|early night?|long day
they’re mid-show|they typed more|then deleted it|they’re stressed|exam week|moving week|it’s the weather
they said yes?|that’s a yes|that’s a maybe|that’s a no|they’re over it|they like me|they don’t
as a friend?|they’re thinking|they’re not thinking|it’s nothing|it’s something|i’d never say k|i said k once
i was busy|maybe they’re busy|read it again|and again|say something|say nothing|it’s just a k`
    .split(/[|\n]/)
    .map((theory) => theory.trim());
  const TINTS = ['butter', 'rose', 'lavender', 'peach', 'mint', 'white'];
  const clamp = (value) => Math.min(1, Math.max(0, value));
  const mix = (from, to, amount) => from + (to - from) * amount;
  const smooth = (value) => value * value * (3 - 2 * value);
  /** How far along `at` is between two points, eased. */
  const during = (at, from, to) => smooth(clamp((at - from) / (to - from)));

  // The hero's pile: theories drop in and heap up along the bottom. With a mouse, each can be
  // picked up and thrown; a tap makes one hop. "Untangle it" pops them all. It rests as soon as
  // everything has settled, and with reduced motion the pile is simply there.
  const hero = document.getElementById('hero');
  const pile = document.getElementById('pile');
  const untangle = document.getElementById('untangle');
  const startPile = () => {
    const M = window.Matter;
    if (!hero || !pile || !untangle || !M) {
      untangle?.remove();
      return;
    }
    const PILE = [
      'are they mad?', 'why the period?', 'was that a joke?', 'should i say sorry?', 'k.',
      'are we ok?', 'they saw it hours ago', 'read it again', 'did i say too much?', '???',
      'is it me?', 'it’s just a k', 'double text?', 'was it my text?', 'they’re busy',
      'k.', 'phone at 2%', 'that’s a maybe', 'typing…', 'what happened tuesday?', 'too keen?',
      'say nothing', 'they hate tacos', 'or did i?', 'ok but why',
    ];
    const STEP = 1000 / 60;
    const engine = M.Engine.create({ enableSleeping: true });
    let items = [];
    let walls = [];
    let timers = [];
    let width = 0;
    let height = 0;
    let frame = 0;
    let last = 0;
    let behind = 0;
    let visible = true;
    let cleared = false;
    let held = null;

    const paint = () => {
      for (const { body, element, w, h } of items) {
        element.style.transform = `translate3d(${body.position.x - w / 2}px, ${body.position.y - h / 2}px, 0) rotate(${body.angle}rad)`;
      }
    };
    const loop = (now) => {
      // Steps are always the same size, whatever the screen's refresh rate: an uneven step would
      // fling everything off the page.
      behind = Math.min(STEP * 4, behind + now - last);
      last = now;
      while (behind >= STEP) {
        M.Engine.update(engine, STEP);
        behind -= STEP;
      }
      paint();
      const resting = !held && !timers.length && items.every(({ body }) => body.isSleeping);
      frame = resting ? 0 : requestAnimationFrame(loop);
    };
    const run = () => {
      const on = visible && !document.hidden && !reduceMotion.matches;
      if (on && !frame) {
        last = performance.now();
        frame = requestAnimationFrame(loop);
      } else if (!on && frame) {
        cancelAnimationFrame(frame);
        frame = 0;
      }
    };
    const wake = () => {
      items.forEach(({ body }) => M.Sleeping.set(body, false));
      run();
    };

    const add = (words, tint, x, y, angle, big) => {
      const element = document.createElement('span');
      element.className = `theory tint-${tint}${big ? ' theory-big' : ''}`;
      element.textContent = words;
      pile.append(element);
      const w = element.offsetWidth;
      const h = element.offsetHeight;
      const edge = Math.min(Math.max(x, w / 2 + 8), width - w / 2 - 8);
      const body = M.Bodies.rectangle(edge, y, w, h, {
        chamfer: { radius: h / 2 - 1 },
        angle,
        restitution: 0.32,
        friction: 0.35,
        frictionAir: 0.012,
        density: 0.0012,
      });
      M.Composite.add(engine.world, body);
      const item = { body, element, w, h };
      items.push(item);
      element.addEventListener('pointerdown', (event) => grab(event, item));
      paint();
    };

    const point = (event) => {
      const box = pile.getBoundingClientRect();
      return { x: event.clientX - box.left, y: event.clientY - box.top };
    };
    const grab = (event, { body, element }) => {
      if (reduceMotion.matches) {
        return;
      }
      wake();
      if (event.pointerType === 'touch') {
        // A finger may be scrolling, so a touch only makes it hop.
        M.Body.setVelocity(body, { x: (Math.random() - 0.5) * 8, y: -11 });
        M.Body.setAngularVelocity(body, (Math.random() - 0.5) * 0.2);
        return;
      }
      event.preventDefault();
      const at = point(event);
      const constraint = M.Constraint.create({
        pointA: at,
        bodyB: body,
        pointB: { x: at.x - body.position.x, y: at.y - body.position.y },
        length: 0,
        stiffness: 0.12,
        damping: 0.08,
      });
      M.Composite.add(engine.world, constraint);
      held = { constraint };
      element.classList.add('held');
      const move = (next) => {
        constraint.pointA = point(next);
        M.Sleeping.set(body, false);
      };
      const drop = () => {
        M.Composite.remove(engine.world, constraint);
        held = null;
        element.classList.remove('held');
        window.removeEventListener('pointermove', move);
        window.removeEventListener('pointerup', drop);
        window.removeEventListener('pointercancel', drop);
        wake();
      };
      window.addEventListener('pointermove', move);
      window.addEventListener('pointerup', drop);
      window.addEventListener('pointercancel', drop);
    };

    const empty = () => {
      timers.forEach(clearTimeout);
      timers = [];
      items.forEach(({ body, element }) => {
        M.Composite.remove(engine.world, body);
        element.remove();
      });
      items = [];
    };
    /** Runs something a little later, and keeps the pile awake until it has. */
    const later = (task, wait) => {
      const timer = setTimeout(() => {
        timers = timers.filter((other) => other !== timer);
        task();
        run();
      }, wait);
      timers.push(timer);
    };
    const settle = () => {
      for (let i = 0; i < 420; i++) {
        M.Engine.update(engine, STEP);
      }
      paint();
    };

    const fill = () => {
      empty();
      width = hero.clientWidth;
      height = hero.clientHeight;
      walls.forEach((wall) => M.Composite.remove(engine.world, wall));
      const still = { isStatic: true, friction: 0.6 };
      walls = [
        M.Bodies.rectangle(width / 2, height + 90, width + 800, 200, still),
        M.Bodies.rectangle(-100, height / 2 - 1000, 200, height + 3000, still),
        M.Bodies.rectangle(width + 100, height / 2 - 1000, 200, height + 3000, still),
      ];
      M.Composite.add(engine.world, walls);
      // Only as many as fit in the space under the words, so the pile never covers them.
      const copy = hero.querySelector('.hero-copy');
      const room = Math.max(80, height - copy.offsetTop - copy.offsetHeight);
      const each = width < 640 ? 7400 : width < 1100 ? 9000 : 15500;
      const count = Math.min(PILE.length, Math.max(5, Math.floor((width * room * 0.62) / each)));
      PILE.slice(0, count).forEach((words, index) => {
        const drop = () =>
          add(
            words,
            TINTS[index % TINTS.length],
            width * (0.08 + (((index * 61) % 100) / 100) * 0.84),
            reduceMotion.matches ? height * 0.5 - index * 50 : -60,
            (((index * 37) % 10) - 5) / 9,
            words === 'k.' || words === '???',
          );
        if (reduceMotion.matches) {
          drop();
        } else {
          later(drop, 250 + index * 110);
        }
      });
      if (reduceMotion.matches) {
        settle();
      }
      run();
    };

    untangle.addEventListener('click', () => {
      cleared = !cleared;
      untangle.textContent = cleared ? 'Again' : 'Untangle it';
      if (!cleared) {
        fill();
        return;
      }
      if (reduceMotion.matches) {
        empty();
        return;
      }
      timers.forEach(clearTimeout);
      timers = [];
      const old = items;
      items = [];
      old.forEach(({ body, element }, index) => {
        // Each one pops where it lies, in quick succession.
        M.Composite.remove(engine.world, body);
        element.style.transitionDelay = `${index * 28}ms`;
        element.classList.add('popped');
      });
      later(() => {
        old.forEach(({ element }) => element.remove());
        add('okay. one thing at a time.', 'mint', width / 2, -60, -0.06, true);
      }, old.length * 28 + 320);
      run();
    });

    let filledFor = hero.clientWidth;
    new ResizeObserver(() => {
      // Phones change height as their toolbars slide away; only a new width starts over.
      if (Math.abs(hero.clientWidth - filledFor) > 40) {
        filledFor = hero.clientWidth;
        cleared = false;
        untangle.textContent = 'Untangle it';
        fill();
      }
    }).observe(hero);
    new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      run();
    }).observe(hero);
    document.addEventListener('visibilitychange', run);
    fill();
  };

  // The scroll scene. One letter in the middle; theories scatter around it; then each finds its
  // place, one thing known and a hundred guessed; then the guesses go, and the choices stay.
  const sort = document.getElementById('sort');
  const pin = document.getElementById('sort-pin');
  const startSort = () => {
    const field = document.getElementById('theories');
    const kay = document.getElementById('kay');
    const know = document.getElementById('tally-know');
    const guess = document.getElementById('tally-guess');
    const choices = document.getElementById('sort-choices');
    const lines = [...document.querySelectorAll('.sort-line')];
    if (!sort || !pin || !field || !kay || !know || !guess || !choices) {
      return;
    }
    const chips = THEORIES.map((words, index) => {
      const element = document.createElement('span');
      element.className = `theory tint-${TINTS[(index * 7) % TINTS.length]}`;
      element.textContent = words;
      field.append(element);
      return { element, w: 0, h: 0, x: 0, y: 0, size: 1, tilt: 0, gx: 0, gy: 0 };
    });
    let small = 0.5;
    let box = { width: 0, height: 0 };
    let middle = { x: 0, y: 0 };
    let home = { x: 0, y: 0, size: 1 };

    const layout = () => {
      const width = pin.clientWidth;
      const height = pin.clientHeight;
      const phone = width < 760;
      box = { width, height };
      const top = lines[0].parentElement.offsetTop + lines[0].parentElement.offsetHeight + 24;
      const tall = height - top - 24;
      middle = { x: width / 2, y: top + tall * 0.5 };
      const edge = phone ? 20 : Math.max(48, (width - 1160) / 2);

      const knowY = top + (phone ? 0 : 20);
      const guessX = phone ? edge : width * 0.4;
      const guessY = phone ? top + 104 : knowY;
      know.style.transform = `translate(${edge}px, ${knowY}px)`;
      guess.style.transform = `translate(${guessX}px, ${guessY}px)`;
      home = phone
        ? { x: width - edge - 50, y: knowY + 40, size: 0.42 }
        : { x: edge + 110, y: knowY + know.offsetHeight + 120, size: 0.85 };

      chips.forEach((chip, index) => {
        chip.w = chip.element.offsetWidth;
        chip.h = chip.element.offsetHeight;
        // A sunflower spiral spreads them evenly, leaving the middle clear for the letter.
        const angle = index * 2.39996;
        const reach = Math.sqrt((index + 14) / 114);
        chip.x = middle.x + Math.cos(angle) * reach * width * (phone ? 0.52 : 0.5);
        chip.y = middle.y + Math.sin(angle) * reach * (tall * 0.5 - 16);
        chip.size = (phone ? 0.5 : 0.84) + ((index * 13) % 10) / 28;
        chip.tilt = ((index * 17) % 21) - 10;
      });

      // Sorted, they line up in rows, at the largest size that fits.
      const left = guessX;
      const right = width - edge;
      const from = guessY + guess.offsetHeight + (phone ? 12 : 24);
      const gap = phone ? 5 : 7;
      for (small = 1; small > 0.3; small -= 0.02) {
        let x = left;
        let y = from;
        for (const chip of chips) {
          if (x + chip.w * small > right) {
            x = left;
            y += chip.h * small + gap;
          }
          chip.gx = x + (chip.w * small) / 2;
          chip.gy = y + (chip.h * small) / 2;
          x += chip.w * small + gap;
        }
        if (y + chips[0].h * small < height - 24) {
          break;
        }
      }
    };

    const put = (element, x, y, size, tilt, seen) => {
      element.style.transform = `translate3d(${x}px, ${y}px, 0) translate(-50%, -50%) rotate(${tilt}deg) scale(${size})`;
      element.style.opacity = seen;
      element.style.visibility = seen > 0.01 ? 'visible' : 'hidden';
    };

    const draw = (at) => {
      const marks = [0, 0.13, 0.43, 0.76, 1.2];
      lines.forEach((line, index) => {
        const arrive = index === 0 ? 1 : during(at, marks[index], marks[index] + 0.035);
        const leave = during(at, marks[index + 1] - 0.03, marks[index + 1]);
        line.style.opacity = arrive * (1 - leave);
        line.style.transform = `translateY(${(1 - arrive) * 24 - leave * 24}px)`;
      });
      chips.forEach((chip, index) => {
        const order = index / chips.length;
        const burst = during(at, 0.1 + order * 0.2, 0.17 + order * 0.2);
        const sorted = during(at, 0.45 + order * 0.1, 0.55 + order * 0.1);
        const gone = during(at, 0.74 + (1 - order) * 0.06, 0.79 + (1 - order) * 0.06);
        const x = mix(mix(middle.x, chip.x, burst), chip.gx, sorted);
        const y = mix(mix(middle.y, chip.y, burst), chip.gy, sorted);
        const size = mix(burst * chip.size, small, sorted) * (1 - gone * 0.6);
        put(chip.element, x, y + gone * 30, size, chip.tilt * (1 - sorted), burst * (1 - gone));
      });
      const away = during(at, 0.45, 0.6);
      const back = during(at, 0.78, 0.88);
      const there = away * (1 - back);
      const shrink = 1 - during(at, 0.1, 0.25) * 0.3;
      put(
        kay,
        mix(middle.x, home.x, there),
        mix(middle.y, home.y, there) - back * box.height * 0.07,
        mix(shrink, home.size, there),
        mix(-4, 0, there),
        1,
      );
      const counted = during(at, 0.56, 0.64) * (1 - during(at, 0.74, 0.79));
      know.style.opacity = counted;
      guess.style.opacity = counted;
      const offer = during(at, 0.85, 0.93);
      choices.style.opacity = offer;
      choices.style.transform = `translate(-50%, ${middle.y + box.height * 0.13 + (1 - offer) * 30}px)`;
    };

    let shown = -1;
    let frame = 0;
    const target = () =>
      reduceMotion.matches
        ? 0.7
        : clamp(-sort.getBoundingClientRect().top / Math.max(1, sort.offsetHeight - innerHeight));
    const follow = () => {
      const goal = target();
      // Trails the scroll a touch, so a mouse wheel's jumps come out smooth.
      shown = shown < 0 || Math.abs(goal - shown) < 0.0008 ? goal : mix(shown, goal, 0.2);
      draw(shown);
      frame = shown === goal ? 0 : requestAnimationFrame(follow);
    };
    const nudge = () => {
      const { top, bottom } = sort.getBoundingClientRect();
      if (!frame && top < innerHeight * 1.2 && bottom > -innerHeight * 0.2) {
        frame = requestAnimationFrame(follow);
      }
    };
    const redo = () => {
      layout();
      shown = -1;
      draw(target());
      nudge();
    };
    window.addEventListener('scroll', nudge, { passive: true });
    reduceMotion.addEventListener?.('change', redo);
    new ResizeObserver(redo).observe(pin);
    redo();
  };

  // Private: the words turn into scrambled characters and back, as they would on the phone.
  const cipher = document.getElementById('cipher');
  if (cipher && !reduceMotion.matches) {
    const plain = cipher.textContent;
    const MARKS = 'x7#k%2q&9z+4v@8w=3';
    let timer = 0;
    let mixed = 0;
    let locking = true;
    const tick = () => {
      cipher.textContent = [...plain]
        .map((letter, index) =>
          index < mixed && letter !== ' '
            ? MARKS[Math.floor(Math.random() * MARKS.length)]
            : letter,
        )
        .join('');
      mixed += locking ? 1 : -1;
      const turn = mixed > plain.length || mixed < 0;
      cipher.classList.toggle('locked', mixed > plain.length / 2);
      if (turn) {
        locking = !locking;
        mixed = Math.min(plain.length, Math.max(0, mixed));
      }
      timer = setTimeout(tick, turn ? 2200 : 45);
    };
    new IntersectionObserver(([entry]) => {
      clearTimeout(timer);
      if (entry.isIntersecting) {
        timer = setTimeout(tick, 1200);
      }
    }).observe(cipher);
  }

  // Your next step: try one on. Nothing is chosen until the visitor chooses it.
  const nextSay = document.getElementById('next-say');
  const nextButtons = [...document.querySelectorAll('#next button')];
  nextButtons.forEach((button) =>
    button.addEventListener('click', () => {
      nextButtons.forEach((other) =>
        other.setAttribute('aria-pressed', String(other === button)),
      );
      if (nextSay) {
        nextSay.textContent = button.dataset.say;
      }
    }),
  );

  // Fonts change the bubbles' sizes, so both scenes start once the fonts are in.
  (document.fonts?.ready ?? Promise.resolve()).then(() => {
    startPile();
    startSort();
  });
})();

// The landing page's small jobs: point every sign-up and log-in link into the app, firm up the
// glass nav once the page scrolls, fade things in as they come into view, run the story (the panel
// shows the scene for whichever line is in the middle of the screen), and run the hero scene,
// where worries drift around a brain until "Untangle it" pops them into clarity.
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

  // SVG's own animations, such as the untangling line, pause and play with their part of the page.
  const playSvgs = (element, on) =>
    element.querySelectorAll('svg').forEach((svg) => {
      if (on && !reduceMotion.matches) {
        svg.unpauseAnimations?.();
      } else {
        svg.pauseAnimations?.();
      }
    });

  // Anything marked to play does so only while it's on screen.
  const play = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      entry.target.classList.toggle('playing', entry.isIntersecting);
    });
  });
  document.querySelectorAll('[data-play]').forEach((element) => play.observe(element));

  // The story: whichever line crosses the middle of the screen is the one the panel shows, and
  // only that scene plays, and only while the story is on screen.
  const typed = document.getElementById('typed');
  const story = document.querySelector('.story');
  const steps = [...document.querySelectorAll('.step')];
  const scenes = [...document.querySelectorAll('.scene')];
  const stepList = document.querySelector('.steps');
  let current = -1;
  let storyVisible = false;
  const showScene = () => {
    scenes.forEach((scene, index) => {
      const on = index === current;
      const playing = on && storyVisible;
      scene.classList.toggle('on', on);
      if (scene.classList.contains('playing') !== playing) {
        scene.classList.toggle('playing', playing);
        playSvgs(scene, playing);
      }
    });
    steps.forEach((step, index) => step.classList.toggle('on', index === current));
    stepList?.style.setProperty(
      '--progress',
      String(steps.length > 1 ? current / (steps.length - 1) : 1),
    );
    typing = current === 0 && storyVisible;
    typeNext();
  };
  const choose = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          current = steps.indexOf(entry.target);
          showScene();
        }
      });
    },
    { rootMargin: '-45% 0px -45% 0px' },
  );
  steps.forEach((step) => choose.observe(step));
  if (story) {
    new IntersectionObserver(([entry]) => {
      storyVisible = entry.isIntersecting;
      if (current < 0) {
        current = 0;
      }
      showScene();
    }).observe(story);
  }

  // With reduced motion, the knot is shown already untangled, and still.
  document.querySelectorAll('svg[data-clear-at]').forEach((svg) => {
    svg.pauseAnimations?.();
    if (reduceMotion.matches) {
      svg.setCurrentTime?.(Number(svg.dataset.clearAt));
    }
  });

  // "Say it however it comes out": a few messages typed out slowly, one after another.
  const MESSAGES = [
    'they left me on read again',
    'was that a joke or not??',
    'should i just say sorry',
    'idk what i did tbh',
  ];
  let typing = false;
  let timer = 0;
  let message = 0;
  let shown = typed?.textContent.length ?? 0;
  let erasing = false;
  function typeNext() {
    clearTimeout(timer);
    if (!typed || !typing || reduceMotion.matches || document.hidden) {
      return;
    }
    const words = MESSAGES[message];
    let wait = 70 + Math.random() * 60;
    if (!erasing && shown < words.length) {
      shown += 1;
    } else if (!erasing) {
      erasing = true;
      wait = 2600;
    } else if (shown > 0) {
      shown -= 1;
      wait = 28;
    } else {
      erasing = false;
      message = (message + 1) % MESSAGES.length;
      wait = 600;
    }
    typed.textContent = MESSAGES[message].slice(0, shown);
    timer = setTimeout(typeNext, wait);
  }
  document.addEventListener('visibilitychange', () => typeNext());

  // Threads behind the hero: tangled, like a hundred theories. Wherever the cursor or a finger
  // moves through them, they ease into calm, parallel lines, and the cleared trail drifts back
  // slowly. "Untangle it" clears them all at once. Drawn only while the hero is on screen; with
  // reduced motion they're drawn once, still.
  const canvas = document.getElementById('threads');
  const hero = canvas?.closest('.hero');
  const context = canvas?.getContext('2d');
  if (canvas && hero && context) {
    const COUNT = 14;
    const POINTS = 56;
    const REACH = 200;
    const strands = Array.from({ length: COUNT }, (_, index) => ({
      lane: (index + 0.5) / COUNT,
      base: 0.15 + (((index * 37) % 13) / 13) * 0.7,
      tilt: (((index * 29) % 11) - 5) / 18,
      amp: 26 + ((index * 13) % 7) * 7,
      wave: 0.007 + ((index * 7) % 5) * 0.0016,
      speed: 0.35 + ((index * 11) % 6) * 0.07,
      phase: index * 1.7,
      calm: new Float32Array(POINTS + 1),
      cleared: 0,
    }));
    let width = 0;
    let height = 0;
    let cleared = 0;
    const pointer = { x: -9999, y: -9999, active: false };

    const size = () => {
      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      width = hero.clientWidth;
      height = hero.clientHeight;
      canvas.width = Math.round(width * ratio);
      canvas.height = Math.round(height * ratio);
      context.setTransform(ratio, 0, 0, ratio, 0, 0);
    };

    const mix = (from, to, amount) => from + (to - from) * amount;

    const draw = (time, settle = false) => {
      context.clearRect(0, 0, width, height);
      const t = time / 1000;
      const top = height * 0.12;
      const span = height * 0.76;
      for (const strand of strands) {
        // "Untangle it" lays every thread out side by side, a little after the one before it.
        strand.cleared = settle
          ? cleared
          : strand.cleared + (cleared - strand.cleared) * (0.035 + strand.lane * 0.02);
        const laid = strand.cleared * strand.cleared * (3 - 2 * strand.cleared);
        let lastX = 0;
        let lastY = 0;
        let calmSum = 0;
        context.beginPath();
        for (let i = 0; i <= POINTS; i++) {
          const x = -40 + ((width + 80) * i) / POINTS;
          const u = x - width / 2;
          // Tangled: waves on waves, so the threads loop over and across each other.
          const tangled =
            strand.base * height +
            u * strand.tilt * 0.35 +
            Math.sin(x * strand.wave + t * strand.speed + strand.phase) * strand.amp +
            Math.sin(x * strand.wave * 2.3 - t * strand.speed * 1.4 + strand.phase * 2) *
              strand.amp *
              0.55 +
            Math.cos(x * strand.wave * 0.5 + t * strand.speed * 0.6) * strand.amp * 0.8;
          // Smoothed: the same thread with its loops let out, along its own middle.
          const smooth =
            strand.base * height + u * strand.tilt * 0.35 + Math.sin(x * 0.004 + t * 0.5) * 5;
          // Laid out: evenly spaced, side by side, breathing together.
          const lane = top + strand.lane * span + Math.sin(x * 0.004 + t * 0.5) * 6;

          // Close to the pointer, a thread smooths out quickly; away from it, it slowly tangles again.
          let target = 0;
          if (pointer.active) {
            const distance = Math.hypot(
              x - pointer.x,
              mix(tangled, smooth, strand.calm[i]) - pointer.y,
            );
            if (distance < REACH) {
              target = (1 - distance / REACH) ** 0.8;
            }
          }
          const current = strand.calm[i];
          strand.calm[i] = settle
            ? target
            : current + (target - current) * (target > current ? 0.14 : 0.004);
          calmSum += Math.max(strand.calm[i], strand.cleared);

          const eased = strand.calm[i] * strand.calm[i] * (3 - 2 * strand.calm[i]);
          const y = mix(mix(tangled, smooth, eased), lane, laid);
          if (i === 0) {
            context.moveTo(x, y);
          } else {
            context.quadraticCurveTo(lastX, lastY, (lastX + x) / 2, (lastY + y) / 2);
          }
          lastX = x;
          lastY = y;
        }
        context.lineTo(lastX, lastY);
        // Tangled threads are a muddled peach; cleared ones turn the app's calm teal.
        const calmness = calmSum / (POINTS + 1);
        const red = Math.round(mix(205, 47, calmness));
        const green = Math.round(mix(150, 107, calmness));
        const blue = Math.round(mix(125, 111, calmness));
        context.strokeStyle = `rgba(${red}, ${green}, ${blue}, ${mix(0.3, 0.42, calmness)})`;
        context.lineWidth = mix(1.1, 1.5, calmness);
        context.stroke();
      }
    };

    let heroVisible = true;
    let threadFrame = 0;
    const threadLoop = (time) => {
      draw(time);
      threadFrame = requestAnimationFrame(threadLoop);
    };
    const runThreads = () => {
      const run = heroVisible && !document.hidden && !reduceMotion.matches;
      if (run && !threadFrame) {
        threadFrame = requestAnimationFrame(threadLoop);
      } else if (!run && threadFrame) {
        cancelAnimationFrame(threadFrame);
        threadFrame = 0;
      }
      if (!run) {
        draw(0, true);
      }
    };

    // The cursor anywhere over the hero, or a finger on it, without getting in the way of scrolling.
    const follow = (clientX, clientY) => {
      const box = canvas.getBoundingClientRect();
      pointer.x = clientX - box.left;
      pointer.y = clientY - box.top;
      pointer.active = pointer.y >= 0 && pointer.y <= box.height;
    };
    window.addEventListener('pointermove', (event) => follow(event.clientX, event.clientY), {
      passive: true,
    });
    const touch = (event) =>
      event.touches[0] && follow(event.touches[0].clientX, event.touches[0].clientY);
    hero.addEventListener('touchstart', touch, { passive: true });
    hero.addEventListener('touchmove', touch, { passive: true });
    const letGo = () => {
      pointer.active = false;
    };
    hero.addEventListener('touchend', letGo, { passive: true });
    document.documentElement.addEventListener('pointerleave', letGo);
    // "Untangle it" clears every thread; "Again" lets them tangle back.
    document.addEventListener('untangle', (event) => {
      cleared = event.detail ? 1 : 0;
      runThreads();
    });

    new ResizeObserver(() => {
      size();
      runThreads();
    }).observe(hero);
    new IntersectionObserver(([entry]) => {
      heroVisible = entry.isIntersecting;
      runThreads();
    }).observe(hero);
    document.addEventListener('visibilitychange', runThreads);
    reduceMotion.addEventListener?.('change', runThreads);
    size();
    runThreads();
  }

  const stage = document.getElementById('stage');
  const room = document.getElementById('room');
  const brain = document.getElementById('brain');
  const button = document.getElementById('untangle');
  if (!stage || !room || !brain || !button) {
    return;
  }

  const thoughts = [...room.querySelectorAll('.thought')];

  // Where each thought starts, as a share of the room, and which way it's heading.
  const STARTS = [
    [0.05, 0.06, 0.6],
    [0.55, 0.1, 2.4],
    [0.18, 0.3, -0.9],
    [0.62, 0.36, 3.6],
    [0.06, 0.62, 1.2],
    [0.42, 0.78, -2.2],
    [0.72, 0.86, 4.4],
  ];
  const BRAIN_REACH = 66;
  // A slow drift, so the scene feels busy in the head but calm to watch.
  const PULL = 14;

  const bodies = thoughts.map((element, index) => {
    const speed = 13 + ((index * 7) % 5) * 2.5;
    const [, , angle] = STARTS[index];
    return {
      element,
      x: 0,
      y: 0,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      speed,
      w: 0,
      h: 0,
    };
  });

  let width = 0;
  let height = 0;
  const measure = () => {
    width = room.clientWidth;
    height = room.clientHeight;
    bodies.forEach((body) => {
      body.w = body.element.offsetWidth;
      body.h = body.element.offsetHeight;
    });
  };

  const place = () => {
    measure();
    bodies.forEach((body, index) => {
      body.x = STARTS[index][0] * Math.max(0, width - body.w);
      body.y = STARTS[index][1] * Math.max(0, height - body.h);
      body.element.style.transform = `translate3d(${body.x}px, ${body.y}px, 0)`;
      body.element.classList.add('placed');
    });
  };

  let lastHit = 0;
  const flinch = (now) => {
    if (now - lastHit < 900) {
      return;
    }
    lastHit = now;
    brain.classList.remove('hit');
    // Restart the buzz even if the last one hasn't finished.
    void brain.offsetWidth;
    brain.classList.add('hit');
    setTimeout(() => brain.classList.remove('hit'), 420);
  };

  const step = (dt, now) => {
    const cx = width / 2;
    const cy = height / 2;
    for (const body of bodies) {
      // Drawn toward the brain at the same pace, so the thoughts keep flying at it.
      const towardX = cx - (body.x + body.w / 2);
      const towardY = cy - (body.y + body.h / 2);
      const away = Math.max(1, Math.hypot(towardX, towardY));
      body.vx += (towardX / away) * PULL * dt;
      body.vy += (towardY / away) * PULL * dt;
      const pace = Math.max(1, Math.hypot(body.vx, body.vy));
      body.vx = (body.vx / pace) * body.speed;
      body.vy = (body.vy / pace) * body.speed;
      body.x += body.vx * dt;
      body.y += body.vy * dt;

      // A thought that reaches the brain bounces off, and the brain buzzes.
      const nearestX = Math.min(Math.max(cx, body.x), body.x + body.w);
      const nearestY = Math.min(Math.max(cy, body.y), body.y + body.h);
      let nx = nearestX - cx;
      let ny = nearestY - cy;
      let gap = Math.hypot(nx, ny);
      if (gap < BRAIN_REACH) {
        if (gap === 0) {
          nx = -towardX;
          ny = -towardY;
          gap = away;
        }
        nx /= gap;
        ny /= gap;
        const depth = BRAIN_REACH - Math.min(gap, BRAIN_REACH);
        body.x += nx * depth;
        body.y += ny * depth;
        const inward = body.vx * nx + body.vy * ny;
        if (inward < 0) {
          body.vx -= 2 * inward * nx;
          body.vy -= 2 * inward * ny;
          flinch(now);
        }
      }

      // And off the edges of the panel.
      const maxX = Math.max(0, width - body.w);
      const maxY = Math.max(0, height - body.h);
      if (body.x < 0 || body.x > maxX) {
        body.vx = -body.vx;
      }
      if (body.y < 0 || body.y > maxY) {
        body.vy = -body.vy;
      }
    }

    // Thoughts bump off each other too, so none hides another for long.
    for (let i = 0; i < bodies.length; i++) {
      for (let j = i + 1; j < bodies.length; j++) {
        const a = bodies[i];
        const b = bodies[j];
        const overlapX = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x);
        const overlapY = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
        if (overlapX <= 0 || overlapY <= 0) {
          continue;
        }
        if (overlapX < overlapY) {
          const side = a.x + a.w / 2 < b.x + b.w / 2 ? -1 : 1;
          a.x += (side * overlapX) / 2;
          b.x -= (side * overlapX) / 2;
          if ((a.vx - b.vx) * side < 0) {
            [a.vx, b.vx] = [b.vx, a.vx];
          }
        } else {
          const side = a.y + a.h / 2 < b.y + b.h / 2 ? -1 : 1;
          a.y += (side * overlapY) / 2;
          b.y -= (side * overlapY) / 2;
          if ((a.vy - b.vy) * side < 0) {
            [a.vy, b.vy] = [b.vy, a.vy];
          }
        }
      }
    }

    for (const body of bodies) {
      body.x = Math.min(Math.max(0, width - body.w), Math.max(0, body.x));
      body.y = Math.min(Math.max(0, height - body.h), Math.max(0, body.y));
      body.element.style.transform = `translate3d(${body.x}px, ${body.y}px, 0)`;
    }
  };

  // Moving only while the scene is on screen, the tab is open, and motion is welcome.
  let visible = true;
  let cleared = false;
  let frame = 0;
  let last = 0;
  const loop = (now) => {
    const dt = Math.min(0.05, (now - last) / 1000 || 0.016);
    last = now;
    step(dt, now);
    frame = requestAnimationFrame(loop);
  };
  const update = () => {
    const run = visible && !cleared && !reduceMotion.matches && !document.hidden;
    stage.classList.toggle('breathing', run);
    if (run && !frame) {
      last = performance.now();
      frame = requestAnimationFrame(loop);
    } else if (!run && frame) {
      cancelAnimationFrame(frame);
      frame = 0;
    }
  };

  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    update();
  }).observe(stage);
  document.addEventListener('visibilitychange', update);
  reduceMotion.addEventListener?.('change', update);
  new ResizeObserver(measure).observe(room);

  // "Untangle it" pops the thoughts one after another; "Again" brings them back.
  button.addEventListener('click', () => {
    if (!cleared) {
      cleared = true;
      update();
      thoughts.forEach((thought, index) => {
        setTimeout(() => thought.classList.add('popped'), reduceMotion.matches ? 0 : index * 70);
      });
      setTimeout(() => stage.classList.add('cleared'), reduceMotion.matches ? 0 : 520);
      document.dispatchEvent(new CustomEvent('untangle', { detail: true }));
      button.textContent = 'Again';
    } else {
      cleared = false;
      stage.classList.remove('cleared');
      document.dispatchEvent(new CustomEvent('untangle', { detail: false }));
      thoughts.forEach((thought) => thought.classList.remove('popped'));
      button.textContent = 'Untangle it';
      update();
    }
  });

  // Fonts change the bubbles' sizes, so they're placed once the fonts are in.
  (document.fonts?.ready ?? Promise.resolve()).then(() => {
    place();
    update();
  });
})();

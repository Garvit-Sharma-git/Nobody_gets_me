// The landing page's two small jobs: point every sign-up and log-in link into the app, and run
// the hero scene, where worries fly at a brain until "Untangle it" pops them into clarity.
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

  const stage = document.getElementById('stage');
  const room = document.getElementById('room');
  const brain = document.getElementById('brain');
  const button = document.getElementById('untangle');
  if (!stage || !room || !brain || !button) {
    return;
  }

  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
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
  const BRAIN_REACH = 55;
  const PULL = 34;

  const bodies = thoughts.map((element, index) => {
    const speed = 26 + ((index * 7) % 5) * 4;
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
    if (now - lastHit < 400) {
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
      button.textContent = 'Again';
    } else {
      cleared = false;
      stage.classList.remove('cleared');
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

/*
 * The hero's brain (zine.js): thousands of small shells laid over the folds of a brain, dark
 * grey in the middle with butter, pink and violet light along its edges. Shells near the cursor
 * lift off and turn pale, then settle back; as the story scrolls it turns, moves, and breaks
 * into pieces that fill the screen, and comes together again.
 *
 * The shape is worked out here, once: shells are placed evenly over a few rounded lobes, settled
 * onto the surface where the lobes blend, and pressed in along a wandering pattern, which makes
 * the folds. It's plain WebGL 2, with no library, model file or simulation: two draw calls a
 * frame. Without WebGL 2 the drawn brain (pages/home.mjs) stays instead.
 */
(() => {
  /** How far apart the shells sit, and how large each is, as shares of the brain's half-length. */
  const APART = 0.0205;
  const SHELL = 0.0215;
  /** Shells tried before giving the page a turn, so making the shape never holds it up. */
  const CHUNK = 2500;
  /** How many of them it tries to place on each side; most find the spot already taken. */
  const TRIES = 60000;
  /** How many places along the cursor's recent path the shells feel. */
  const WAKE = 8;

  /** One side's lobes: centre, radii, share of the shells. x runs front to back, z outwards. */
  const LOBES = [
    { c: [-0.02, 0.17, 0.24], r: [0.86, 0.6, 0.42], share: 0.4 },
    { c: [-0.5, 0.06, 0.24], r: [0.48, 0.46, 0.35], share: 0.17 },
    { c: [0.56, 0.06, 0.22], r: [0.43, 0.42, 0.33], share: 0.14 },
    { c: [-0.16, -0.3, 0.4], r: [0.5, 0.19, 0.25], share: 0.16 },
    { c: [0.52, -0.42, 0.18], r: [0.35, 0.23, 0.32], share: 0.11, cerebellum: true },
    { c: [0.2, -0.56, 0.0], r: [0.09, 0.3, 0.1], share: 0.02, stem: true },
  ];
  const BLEND = 0.03;

  const clamp = (value, min = 0, max = 1) => Math.min(max, Math.max(min, value));

  /** A small, repeatable random sequence: the same brain on every visit. */
  let seed = 8420;
  const random = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  /** Waves in every direction at one wavelength: where their sum crosses zero, a fold runs. */
  const waves = (count, frequency) =>
    Array.from({ length: count }, () => {
      const up = random() * 2 - 1;
      const turn = random() * Math.PI * 2;
      const flat = Math.sqrt(1 - up * up);
      const k = frequency * (0.82 + random() * 0.36);
      return [Math.cos(turn) * flat * k, Math.sin(turn) * flat * k, up * k, random() * 6.2831];
    });

  /** Roughly how far a point is from the surface (negative inside); both sides are the same. */
  function distance(x, y, side) {
    const z = Math.abs(side);
    let sum = 0;
    for (const { c, r } of LOBES) {
      const px = (x - c[0]) / r[0];
      const py = (y - c[1]) / r[1];
      const pz = (z - c[2]) / r[2];
      const near = Math.sqrt(px * px + py * py + pz * pz);
      const slope = Math.hypot(px / r[0], py / r[1], pz / r[2]) || 1e-6;
      sum += Math.exp(-(near * (near - 1)) / slope / BLEND);
    }
    return -BLEND * Math.log(sum || 1e-300);
  }

  /** Every shell: where it rests, which way it faces, and four numbers of its own. */
  async function makeShells() {
    const folds = waves(9, 23);
    const bend = waves(4, 4.5);
    const shells = [];
    const taken = new Map();
    const cell = (v) => Math.floor(v / APART) + 200;
    const key = (i, j, k) => (i * 400 + j) * 400 + k;
    const crowded = (x, y, z) => {
      const [i, j, k] = [cell(x), cell(y), cell(z)];
      for (let a = -1; a <= 1; a++) {
        for (let b = -1; b <= 1; b++) {
          for (let c = -1; c <= 1; c++) {
            const near = taken.get(key(i + a, j + b, k + c));
            if (near && Math.hypot(near[0] - x, near[1] - y, near[2] - z) < APART) {
              return true;
            }
          }
        }
      }
      taken.set(key(i, j, k), [x, y, z]);
      return false;
    };
    for (let tried = 1; tried <= TRIES; tried++) {
      if (tried % CHUNK === 0) {
        await new Promise((resolve) => setTimeout(resolve));
      }
      let pick = random();
      const lobe = LOBES.find(({ share }) => (pick -= share) < 0) ?? LOBES[0];
      const up = random() * 2 - 1;
      const turn = random() * Math.PI * 2;
      const flat = Math.sqrt(1 - up * up);
      let x = lobe.c[0] + lobe.r[0] * flat * Math.cos(turn);
      let y = lobe.c[1] + lobe.r[1] * flat * Math.sin(turn);
      let z = lobe.c[2] + lobe.r[2] * up;
      if (z < 0 || distance(x, y, z) < -0.05) {
        continue;
      }
      let nx = 0;
      let ny = 0;
      let nz = 1;
      for (let settle = 0; settle < 2; settle++) {
        const d = distance(x, y, z);
        nx = distance(x + 0.004, y, z) - d;
        ny = distance(x, y + 0.004, z) - d;
        nz = distance(x, y, z + 0.004) - d;
        const size = Math.hypot(nx, ny, nz) || 1;
        nx /= size;
        ny /= size;
        nz /= size;
        x -= nx * d;
        y -= ny * d;
        z -= nz * d;
      }

      // How near this shell is to a fold's valley, and which way the ground falls into it.
      let value = 0;
      let gx = 0;
      let gy = 0;
      let gz = 0;
      let width = 0.42;
      let depth = 0.075;
      if (lobe.stem) {
        value = 1;
        depth = 0;
      } else if (lobe.cerebellum) {
        // Fine, close and nearly level.
        const slant = y * 62 + x * 14 + Math.sin(x * 7) * 1.6;
        value = Math.sin(slant);
        gx = Math.cos(slant) * 14;
        gy = Math.cos(slant) * 62;
        width = 0.5;
        depth = 0.02;
      } else {
        let shift = 0;
        for (const [a, b, c, phase] of bend) {
          shift += Math.sin(a * x + b * y + c * z + phase) * 0.03;
        }
        for (const [a, b, c, phase] of folds) {
          const at = a * (x + shift) + b * (y - shift) + c * (z + shift * 0.5) + phase;
          value += Math.cos(at) / 2.1;
          const slope = -Math.sin(at) / 2.1;
          gx += a * slope;
          gy += b * slope;
          gz += c * slope;
        }
      }
      let valley = Math.exp(-((value / width) ** 2));
      // Between the two halves.
      valley = Math.max(valley, Math.exp(-((z / 0.03) ** 2)));
      if (crowded(x, y, z) || random() < valley * 0.35) {
        continue;
      }
      const fall = ((2 * value) / (width * width)) * valley * depth;
      const along = (gx * nx + gy * ny + gz * nz) * fall;
      const tx = nx - (gx * fall - along * nx) * 0.9;
      const ty = ny - (gy * fall - along * ny) * 0.9;
      const tz = nz - (gz * fall - along * nz) * 0.9;
      const size = Math.hypot(tx, ty, tz) || 1;
      const lift = -valley * depth + random() * 0.008;
      for (const side of [1, -1]) {
        shells.push([
          x + nx * lift,
          y + ny * lift,
          (z + nz * lift) * side,
          tx / size,
          ty / size,
          (tz / size) * side,
          random(),
          random(),
          random(),
          valley,
        ]);
      }
    }
    // In no order, so drawing only some of them still covers it evenly.
    for (let i = shells.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      [shells[i], shells[j]] = [shells[j], shells[i]];
    }
    return { count: shells.length, data: new Float32Array(shells.flat()) };
  }

  /** The dark body just under the shells: it hides the far side. */
  function makeBody() {
    const across = 96;
    const down = 64;
    const places = [];
    for (let j = 0; j <= down; j++) {
      const tilt = (j / down) * Math.PI;
      for (let i = 0; i <= across; i++) {
        const turn = (i / across) * Math.PI * 2;
        const dx = Math.sin(tilt) * Math.cos(turn);
        const dy = Math.cos(tilt);
        const dz = Math.sin(tilt) * Math.sin(turn);
        let r = 1.4;
        for (let step = 0; step < 24; step++) {
          r -= Math.max(-0.05, distance(0.05 + dx * r, dy * r, dz * r)) * 0.8;
        }
        r -= 0.085;
        places.push(0.05 + dx * r, dy * r, dz * r);
      }
    }
    const faces = [];
    for (let j = 0; j < down; j++) {
      for (let i = 0; i < across; i++) {
        const a = j * (across + 1) + i;
        const b = a + across + 1;
        faces.push(a, b, a + 1, a + 1, b, b + 1);
      }
    }
    return { places: new Float32Array(places), faces: new Uint16Array(faces) };
  }

  /** One shell: three faces rising to a tip, and its base; each corner with its face's normal. */
  function makeShell() {
    const [a, b, c, tip] = [
      [-0.62, -0.5, 0],
      [0.62, -0.5, 0],
      [0, 0.86, 0],
      [0, -0.12, 0.62],
    ];
    const out = [];
    for (const [p, q, r] of [
      [a, b, tip],
      [b, c, tip],
      [c, a, tip],
      [a, c, b],
    ]) {
      const u = q.map((v, i) => v - p[i]);
      const w = r.map((v, i) => v - p[i]);
      const n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
      const size = Math.hypot(...n);
      for (const corner of [p, q, r]) {
        out.push(...corner, ...n.map((v) => v / size));
      }
    }
    return new Float32Array(out);
  }

  // Everything is worked out in the screen's own pixels, around the brain's centre.
  const VIEW = `
    uniform mat3 uTurn;
    uniform vec2 uScreen;
    uniform vec3 uPlace; // centre x and y, and half-length
    vec4 seen(vec3 v) {
      float near = 1.0 / (1.0 - v.z / uPlace.z * 0.14);
      vec2 at = uPlace.xy + v.xy * near;
      return vec4(at / uScreen * 2.0 - 1.0, -v.z / uScreen.x * 0.6, 1.0);
    }`;

  const BODY_VERTEX = `#version 300 es
    in vec3 place;
    uniform float uBody;
    ${VIEW}
    void main() { gl_Position = seen(uTurn * place * uPlace.z * uBody); }`;
  const BODY_FRAGMENT = `#version 300 es
    precision mediump float;
    out vec4 colour;
    void main() { colour = vec4(0.055, 0.045, 0.06, 1.0); }`;

  const SHELL_VERTEX = `#version 300 es
    in vec3 corner;
    in vec3 face;
    in vec3 place;
    in vec3 facing;
    in vec4 own;
    uniform float uTime;
    uniform float uBreak;
    uniform float uSize;
    uniform vec4 uWake[${WAKE}];
    out vec3 vColour;
    ${VIEW}

    vec3 spun(vec3 v, vec3 axis, float angle) {
      return mix(axis * dot(axis, v), v, cos(angle)) + cross(axis, v) * sin(angle);
    }

    void main() {
      float phase = own.x * 6.2831;
      vec3 up = normalize(cross(facing, vec3(0.9, 0.3, 0.31)));
      vec3 across = cross(up, facing);
      vec3 home = uTurn * place * uPlace.z;
      home *= 1.0 + 0.008 * sin(uTime * 0.8 - place.x * 1.6);

      // The cursor's wake: shells near it lift off, turn over and drift, then settle back.
      vec2 at = uPlace.xy + home.xy;
      float reach = uPlace.z * 0.3;
      float heat = 0.0;
      vec2 push = vec2(0.0);
      for (int i = 0; i < ${WAKE}; i++) {
        vec2 away = at - uWake[i].xy;
        float near = exp(-dot(away, away) / (reach * reach));
        heat = max(heat, near * min(1.0, length(uWake[i].zw)));
        push += (uWake[i].zw * 0.5 + away / reach * length(uWake[i].zw)) * near;
      }
      heat *= smoothstep(-0.2, 0.3, (uTurn * facing).z) * (0.25 + own.y * 0.75);

      // Broken up: each leaves in its own time, for its own place on the screen.
      float gone = smoothstep(own.z * 0.5, own.z * 0.5 + 0.5, uBreak);
      vec2 spread = vec2(fract(own.x * 97.13), fract(own.y * 57.31)) * 2.0 - 1.0;
      // Leaving the middle clear for the words.
      float middle = length(spread / vec2(0.75, 0.42));
      spread *= middle < 1.0 ? 1.0 / max(middle, 0.35) : 1.0;
      vec2 far = uScreen * 0.5 + spread * uScreen * 0.56;
      far += vec2(sin(uTime * 0.23 + phase), cos(uTime * 0.19 + phase * 1.7)) * 14.0;
      vec3 apart = vec3(far - uPlace.xy, (own.x - 0.5) * uPlace.z);

      // Its own turn: a lean of its own, more in the wake, tumbling once it's broken off.
      vec3 axis = normalize(vec3(own.x - 0.5, own.y - 0.5, own.z - 0.4));
      float tumble = heat * (2.0 + own.x * 4.0) + gone * (phase + uTime * (0.2 + own.y * 0.5));
      float lean = (own.x - 0.5) * 1.4;
      mat3 lay = mat3(across, up, facing);
      vec3 local = spun(corner, vec3(0.0, 0.0, 1.0), lean);
      vec3 flat_ = spun(face, vec3(0.0, 0.0, 1.0), lean);
      vec3 n = uTurn * spun(lay * flat_, axis, tumble);
      vec3 shape = uTurn * spun(lay * local, axis, tumble);

      float size = uSize * (0.8 + own.y * 0.4) * mix(1.0, 0.75 + pow(own.y, 30.0) * 5.0, gone);
      vec3 v = home + uTurn * facing * uPlace.z * heat * (0.06 + own.x * 0.2);
      v.xy += push * uPlace.z * 0.09 * (0.3 + own.x);
      v = mix(v, apart, gone);
      gl_Position = seen(v + shape * size);

      if (n.z < 0.0) n = -n;
      vec3 out_ = mix(uTurn * facing, n, gone);
      float edge = pow(1.0 - clamp(out_.z, 0.0, 1.0), 1.6);
      float key = max(0.0, dot(n, normalize(vec3(-0.35, 0.6, 0.75))));
      // Cool grey, then light from the sides: butter above and below, violet and pink between.
      vec3 c = vec3(0.6, 0.58, 0.66) * (0.1 + key * key * 0.62);
      float warm = pow(max(0.0, dot(n, normalize(vec3(0.6, 0.65, 0.15)))), 2.0)
        + pow(max(0.0, dot(n, normalize(vec3(-0.1, -0.95, 0.25)))), 2.0) * 1.3
        + pow(max(0.0, dot(n, normalize(vec3(-0.5, 0.85, 0.05)))), 3.0);
      float cool = pow(max(0.0, dot(n, normalize(vec3(-0.95, -0.1, 0.25)))), 2.0)
        + pow(max(0.0, dot(n, normalize(vec3(0.95, -0.25, 0.2)))), 3.0);
      float band = 0.5 + 0.5 * sin(place.x * 5.0 + place.y * 7.0 + abs(place.z) * 6.0);
      c += vec3(1.0, 0.76, 0.24) * warm * (0.22 + edge * 1.1) * (0.35 + band * 0.75);
      c += mix(vec3(0.5, 0.36, 1.0), vec3(1.0, 0.45, 0.7), band) * cool * (0.25 + edge * 0.9);
      c += vec3(0.1, 0.4, 0.42) * (1.0 - band) * key * 0.22;
      c *= 1.0 - own.w * 0.82 * (1.0 - gone);
      c = mix(c, vec3(1.0, 0.97, 0.93) * (0.35 + key * 0.75), min(1.0, heat * 1.5) * (1.0 - gone));
      vColour = c;
    }`;
  const SHELL_FRAGMENT = `#version 300 es
    precision mediump float;
    in vec3 vColour;
    out vec4 colour;
    void main() { colour = vec4(vColour, 1.0); }`;

  function link(gl, vertex, fragment) {
    const program = gl.createProgram();
    for (const [type, source] of [
      [gl.VERTEX_SHADER, vertex],
      [gl.FRAGMENT_SHADER, fragment],
    ]) {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      gl.attachShader(program, shader);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      return null;
    }
    const at = (name) => gl.getUniformLocation(program, name);
    return { program, at };
  }

  /** Makes the brain on a canvas; null where there's no WebGL 2. */
  async function create(canvas) {
    const gl = canvas.getContext('webgl2', {
      failIfMajorPerformanceCaveat: true,
      alpha: true,
      antialias: true,
    });
    // Without a graphics card it would only slow the page down: the drawn brain is better there.
    // Some browsers say so only in the renderer's name.
    const about = gl?.getExtension('WEBGL_debug_renderer_info');
    if (
      about &&
      /swiftshader|llvmpipe|basic render/i.test(gl.getParameter(about.UNMASKED_RENDERER_WEBGL))
    ) {
      return null;
    }
    const body = gl && link(gl, BODY_VERTEX, BODY_FRAGMENT);
    const shell = gl && link(gl, SHELL_VERTEX, SHELL_FRAGMENT);
    if (!body || !shell) {
      return null;
    }
    const attribute = (program, name, size, stride, offset, each = 0) => {
      const where = gl.getAttribLocation(program, name);
      gl.enableVertexAttribArray(where);
      gl.vertexAttribPointer(where, size, gl.FLOAT, false, stride * 4, offset * 4);
      gl.vertexAttribDivisor(where, each);
    };
    const { count, data } = await makeShells();
    const shellArray = gl.createVertexArray();
    gl.bindVertexArray(shellArray);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, makeShell(), gl.STATIC_DRAW);
    attribute(shell.program, 'corner', 3, 6, 0);
    attribute(shell.program, 'face', 3, 6, 3);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    attribute(shell.program, 'place', 3, 10, 0, 1);
    attribute(shell.program, 'facing', 3, 10, 3, 1);
    attribute(shell.program, 'own', 4, 10, 6, 1);
    const { places, faces } = makeBody();
    const bodyArray = gl.createVertexArray();
    gl.bindVertexArray(bodyArray);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, places, gl.STATIC_DRAW);
    attribute(body.program, 'place', 3, 3, 0);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, faces, gl.STATIC_DRAW);

    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);

    // Each place in the wake follows the one ahead of it, so a movement trails off smoothly.
    const wake = new Float32Array(WAKE * 4);
    let cursor = null;
    let last = 0;
    const trail = (dt) => {
      if (!cursor || dt <= 0) {
        return;
      }
      let [aheadX, aheadY] = cursor;
      const follow = 1 - Math.exp(-dt * 13);

      for (let i = 0; i < WAKE * 4; i += 4) {
        const dx = (aheadX - wake[i]) * follow;
        const dy = (aheadY - wake[i + 1]) * follow;
        aheadX = wake[i] += dx;
        aheadY = wake[i + 1] += dy;
        const speed = Math.hypot(dx, dy) / dt;
        // How hard it pushes, from 0 to 1: up at once, and slowly back to nothing.
        const push = speed > 1 ? (1 - Math.exp(-speed / 260)) / (speed * dt) : 0;
        const stronger = Math.hypot(dx, dy) * push > Math.hypot(wake[i + 2], wake[i + 3]);
        const ease = 1 - Math.exp(-dt * (stronger ? 10 : 1.8));
        wake[i + 2] += (dx * push - wake[i + 2]) * ease;
        wake[i + 3] += (dy * push - wake[i + 3]) * ease;
      }
    };

    return {
      /** Where the cursor is, in the canvas's own pixels from its top left. */
      stir(x, y) {
        const place = [x, canvas.clientHeight - y];
        if (!cursor) {
          for (let i = 0; i < WAKE * 4; i += 4) {
            wake.set(place, i);
          }
        }
        cursor = place;
      },
      /**
       * Draws it: centred at `x`, `y` with a half-length of `half`, in pixels from the canvas's top
       * left; `turn` in degrees; `apart` from 0 (whole) to 1 (in pieces across the screen);
       * `light` its shells' size, 0 to nothing; at `seconds` on its own clock.
       */
      draw({ x, y, half, turn = 0, apart = 0, light = 1, seconds = 0 }) {
        const ratio = Math.min(window.devicePixelRatio || 1, 2);
        const [W, H] = [canvas.clientWidth, canvas.clientHeight];
        if (!W || !H || gl.isContextLost()) {
          return;
        }
        if (canvas.width !== Math.round(W * ratio) || canvas.height !== Math.round(H * ratio)) {
          canvas.width = Math.round(W * ratio);
          canvas.height = Math.round(H * ratio);
        }
        trail(clamp(seconds - last, 0, 0.1));
        last = seconds;
        gl.viewport(0, 0, canvas.width, canvas.height);
        gl.clearColor(0, 0, 0, 0);
        gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
        if (light <= 0) {
          return;
        }
        const around = (turn * Math.PI) / 180 + 0.3 + Math.sin(seconds * 0.4) * 0.07;
        const tip = 0.08 + Math.sin(seconds * 0.31) * 0.03;
        const [cy, sy, cx, sx] = [Math.cos(around), Math.sin(around), Math.cos(tip), Math.sin(tip)];
        // Around, then tipped a little towards you; by columns.
        const turned = [cy, sx * sy, -cx * sy, 0, cx, sx, sy, -sx * cy, cx * cy];
        const view = ({ program, at }) => {
          gl.useProgram(program);
          gl.uniformMatrix3fv(at('uTurn'), false, turned);
          gl.uniform2f(at('uScreen'), W, H);
          gl.uniform3f(at('uPlace'), x, H - y, half);
        };
        // The body is only there while the shells still cover it.
        const whole = (1 - clamp(apart / 0.3)) * light;
        if (whole > 0) {
          view(body);
          gl.bindVertexArray(bodyArray);
          gl.uniform1f(body.at('uBody'), whole);
          gl.drawElements(gl.TRIANGLES, faces.length, gl.UNSIGNED_SHORT, 0);
        }
        // A small brain has fewer, larger shells, so they never turn to dust.
        const share = clamp((half / 270) ** 2, 0.36, 1);
        view(shell);
        gl.bindVertexArray(shellArray);
        gl.uniform1f(shell.at('uTime'), seconds);
        gl.uniform1f(shell.at('uBreak'), apart);
        gl.uniform1f(shell.at('uSize'), (SHELL * half * light) / Math.sqrt(share));
        gl.uniform4fv(shell.at('uWake'), wake);
        gl.drawArraysInstanced(gl.TRIANGLES, 0, 12, Math.round(count * share));
      },
    };
  }

  window.nobodyGetsMeBrain = Object.freeze({ create });
})();

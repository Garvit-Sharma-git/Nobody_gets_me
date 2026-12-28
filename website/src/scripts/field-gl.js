/*
 * The depth behind the Thought Field, in WebGL: a slow drift of particles and the fine lines
 * that connect each thought to the moment it came from. It draws through the same camera as
 * the thoughts (field.js), so the lines meet the words exactly. Larger screens only; field.js
 * decides, and calls render() once a frame while the page is in front.
 */
import * as THREE from 'three';

const PARTICLES = 460;
const MAX_LINKS = 48;
/** Sharp enough on any screen, without drawing four times the pixels on a dense one. */
const MAX_RATIO = 1.5;

function token(name, fallback) {
  const value = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  return value || fallback;
}

/** A small, repeatable random sequence, so the field looks the same on every visit. */
function seeded(seed) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

const POINT_VERTEX = /* glsl */ `
  attribute vec3 colour;
  attribute float size;
  attribute float seed;
  uniform float uTime;
  uniform float uScale;
  varying vec3 vColour;
  varying float vFade;
  void main() {
    vec3 p = position;
    p.x += sin(uTime * 0.07 + seed * 6.2831) * 0.35;
    p.y += cos(uTime * 0.05 + seed * 4.1) * 0.25;
    vec4 view = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * view;
    gl_PointSize = size * uScale / -view.z;
    vColour = colour;
    vFade = clamp(1.0 - (-view.z - 6.0) / 18.0, 0.18, 1.0);
  }
`;

const POINT_FRAGMENT = /* glsl */ `
  varying vec3 vColour;
  varying float vFade;
  void main() {
    float d = length(gl_PointCoord - 0.5);
    float alpha = smoothstep(0.5, 0.0, d) * 0.28 * vFade;
    gl_FragColor = vec4(vColour, alpha);
    #include <colorspace_fragment>
  }
`;

const LINE_VERTEX = /* glsl */ `
  attribute float alpha;
  varying float vAlpha;
  void main() {
    vAlpha = alpha;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const LINE_FRAGMENT = /* glsl */ `
  uniform vec3 uColour;
  varying float vAlpha;
  void main() {
    gl_FragColor = vec4(uColour, vAlpha);
    #include <colorspace_fragment>
  }
`;

export function createFieldGL(canvas) {
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({
      canvas,
      alpha: true,
      antialias: true,
      powerPreference: 'low-power',
    });
  } catch {
    return null;
  }
  renderer.setClearColor(0x000000, 0);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, MAX_RATIO));
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 100);

  const palette = [
    [new THREE.Color(token('--teal-bright', '#4c9296')), 0.5],
    [new THREE.Color(token('--ink-faint', '#8f887d')), 0.2],
    [new THREE.Color(token('--teal', '#2f6b6f')), 0.18],
    [new THREE.Color(token('--peach', '#f8d9c4')), 0.12],
  ];
  const random = seeded(20261224);
  const positions = new Float32Array(PARTICLES * 3);
  const colours = new Float32Array(PARTICLES * 3);
  const sizes = new Float32Array(PARTICLES);
  const seeds = new Float32Array(PARTICLES);
  for (let i = 0; i < PARTICLES; i++) {
    positions[i * 3] = (random() - 0.5) * 22;
    positions[i * 3 + 1] = (random() - 0.5) * 14;
    positions[i * 3 + 2] = -16 + random() * 19;
    let pick = random();
    let colour = palette[0][0];
    for (const [candidate, weight] of palette) {
      if (pick < weight) {
        colour = candidate;
        break;
      }
      pick -= weight;
    }
    colours.set([colour.r, colour.g, colour.b], i * 3);
    sizes[i] = 0.03 + random() * 0.07;
    seeds[i] = random();
  }
  const points = new THREE.BufferGeometry();
  points.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  points.setAttribute('colour', new THREE.BufferAttribute(colours, 3));
  points.setAttribute('size', new THREE.BufferAttribute(sizes, 1));
  points.setAttribute('seed', new THREE.BufferAttribute(seeds, 1));
  const pointMaterial = new THREE.ShaderMaterial({
    vertexShader: POINT_VERTEX,
    fragmentShader: POINT_FRAGMENT,
    uniforms: { uTime: { value: 0 }, uScale: { value: 1 } },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  scene.add(new THREE.Points(points, pointMaterial));

  const linePositions = new Float32Array(MAX_LINKS * 2 * 3);
  const lineAlpha = new Float32Array(MAX_LINKS * 2);
  const lines = new THREE.BufferGeometry();
  lines.setAttribute('position', new THREE.BufferAttribute(linePositions, 3));
  lines.setAttribute('alpha', new THREE.BufferAttribute(lineAlpha, 1));
  const lineMaterial = new THREE.ShaderMaterial({
    vertexShader: LINE_VERTEX,
    fragmentShader: LINE_FRAGMENT,
    uniforms: { uColour: { value: new THREE.Color(token('--teal-bright', '#4c9296')) } },
    transparent: true,
    depthWrite: false,
  });
  scene.add(new THREE.LineSegments(lines, lineMaterial));

  let size = [0, 0];
  let drawn = 0;

  return {
    /** Compiles the shaders off the critical path, so the first frame that draws them is quick. */
    async warm() {
      try {
        await renderer.compileAsync(scene, camera);
      } catch {
        // Older drivers compile on the first draw instead.
      }
    },
    render({ camera: cam, ctx, links, seconds }) {
      // A new size, or a new screen density (another monitor, a zoom): the drawing buffer is
      // made again at the new resolution, never above 1.5 pixels to the point. The particles
      // are sized from it below, so they stay as sharp, and as large, as before.
      const ratio = Math.min(window.devicePixelRatio || 1, MAX_RATIO);
      if (ratio !== renderer.getPixelRatio()) {
        renderer.setPixelRatio(ratio);
        size = [0, 0];
      }
      if (size[0] !== ctx.W || size[1] !== ctx.H) {
        size = [ctx.W, ctx.H];
        renderer.setSize(ctx.W, ctx.H, false);
        canvas.dataset.ratio = String(ratio);
      }
      camera.aspect = ctx.W / Math.max(1, ctx.H);
      camera.position.set(cam.x, cam.y, cam.z);
      camera.lookAt(cam.x, cam.y, cam.z - 1);
      camera.updateProjectionMatrix();
      pointMaterial.uniforms.uTime.value = seconds;
      pointMaterial.uniforms.uScale.value =
        (ctx.H / 2 / Math.tan((camera.fov * Math.PI) / 360)) * renderer.getPixelRatio();

      const count = Math.min(MAX_LINKS, links.length);
      for (let i = 0; i < count; i++) {
        const { from, to, alpha } = links[i];
        linePositions.set(from, i * 6);
        linePositions.set(to, i * 6 + 3);
        lineAlpha[i * 2] = alpha;
        lineAlpha[i * 2 + 1] = alpha * 0.15;
      }
      lines.setDrawRange(0, count * 2);
      lines.attributes.position.needsUpdate = true;
      lines.attributes.alpha.needsUpdate = true;

      renderer.render(scene, camera);
      drawn += 1;
      canvas.dataset.frames = String(drawn);
    },
    dispose() {
      points.dispose();
      lines.dispose();
      pointMaterial.dispose();
      lineMaterial.dispose();
      renderer.dispose();
    },
  };
}

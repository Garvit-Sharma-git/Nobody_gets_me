/*
 * Shrinks a review recording to a size that's easy to keep and share, with readable motion:
 * VP9 in WebM at a capped bitrate, using the ffmpeg that Playwright already installs (so there's
 * nothing new to install). Review recordings live in website/review/, which git and Firebase
 * Hosting both ignore; they're never part of the site.
 *
 *   node website/scripts/compress-video.mjs <in.webm> [out.webm] [--max-mb=25] [--width=1280] [--keep]
 *
 * Writes <out> (default: <in> with .small.webm), checks that it opens, lasts as long as the
 * original and is under the limit, and only then, unless --keep, replaces the original with it.
 */
import { spawn } from 'node:child_process';
import { readdir, rename, rm, stat } from 'node:fs/promises';
import { homedir } from 'node:os';
import path from 'node:path';

const args = process.argv.slice(2);
const files = args.filter((arg) => !arg.startsWith('--'));
const option = (name, fallback) =>
  args.find((arg) => arg.startsWith(`--${name}=`))?.split('=')[1] ?? fallback;
const input = files[0];
if (!input) {
  console.error('Usage: node website/scripts/compress-video.mjs <in.webm> [out.webm]');
  process.exit(1);
}
const output = files[1] ?? input.replace(/\.webm$/, '.small.webm');
const maxMB = Number(option('max-mb', 25));
// Wider recordings are scaled to this width: text stays readable, and the bits go further.
const maxWidth = Number(option('width', 1280));
const keep = args.includes('--keep');

/** Playwright's own ffmpeg, wherever this platform keeps it. */
async function findFfmpeg() {
  const roots = [
    process.env.PLAYWRIGHT_BROWSERS_PATH,
    process.env.LOCALAPPDATA && path.join(process.env.LOCALAPPDATA, 'ms-playwright'),
    path.join(homedir(), 'Library', 'Caches', 'ms-playwright'),
    path.join(homedir(), '.cache', 'ms-playwright'),
  ].filter(Boolean);
  for (const root of roots) {
    const folders = await readdir(root).catch(() => []);
    for (const folder of folders
      .filter((name) => name.startsWith('ffmpeg-'))
      .sort()
      .reverse()) {
      for (const name of ['ffmpeg-win64.exe', 'ffmpeg-mac', 'ffmpeg-linux']) {
        const candidate = path.join(root, folder, name);
        if (await stat(candidate).catch(() => null)) {
          return candidate;
        }
      }
    }
  }
  throw new Error('Playwright’s ffmpeg was not found (npx playwright install ffmpeg).');
}

const run = (binary, list) =>
  new Promise((resolve, reject) => {
    const child = spawn(binary, list, { stdio: ['ignore', 'ignore', 'pipe'] });
    let log = '';
    child.stderr.on('data', (chunk) => (log += chunk));
    child.on('close', (code) => (code === 0 ? resolve(log) : reject(new Error(log.slice(-2000)))));
  });

/** How long a recording lasts, in seconds, from its header as ffmpeg reads it. */
async function duration(binary, file) {
  const log = await run(binary, ['-hide_banner', '-i', file]).catch((error) => error.message);
  const found = log.match(/(?:Duration|DURATION)\s*:\s*(\d+):(\d+):(\d+(?:\.\d+)?)/);
  return found ? Number(found[1]) * 3600 + Number(found[2]) * 60 + Number(found[3]) : 0;
}

const ffmpeg = await findFfmpeg();
const seconds = await duration(ffmpeg, input);
if (!seconds) {
  throw new Error(`Couldn’t read ${input}.`);
}
// Aim at 90% of the limit, leaving room for the container. The encoder can still overshoot
// on screen recordings, so if it does, it tries again at a rate scaled down to match.
const encode = (kbps) =>
  run(ffmpeg, [
    '-hide_banner',
    '-y',
    '-i',
    input,
    '-an',
    '-c:v',
    'libvpx-vp9',
    '-vf',
    `scale='min(${maxWidth},iw)':-2`,
    '-b:v',
    `${kbps}k`,
    '-minrate',
    `${kbps}k`,
    '-maxrate',
    `${kbps}k`,
    '-bufsize',
    `${kbps * 2}k`,
    '-deadline',
    'good',
    '-cpu-used',
    '4',
    '-row-mt',
    '1',
    output,
  ]);
// Megabytes as in 1,000,000 bytes, the stricter reading of a limit. The first try already
// allows for the overshoot this encoder shows on screen recordings (about 30%).
const aim = maxMB * 0.85;
let kbps = Math.max(200, Math.floor((aim * 8 * 1000) / seconds / 1.3));
for (let attempt = 0; attempt < 3; attempt++) {
  console.log(`  ${path.basename(input)}: ${seconds.toFixed(1)}s, at ${kbps} kb/s`);
  await encode(kbps);
  const made = (await stat(output)).size / 1e6;
  if (made <= maxMB) {
    break;
  }
  kbps = Math.max(150, Math.floor(kbps * (aim / made)));
}

// Checked before anything is replaced: it opens, it's as long, and it's small enough.
const size = (await stat(output)).size / 1e6;
const after = await duration(ffmpeg, output);
const before = (await stat(input)).size / 1e6;
console.log(
  `  ${before.toFixed(1)} MB → ${size.toFixed(1)} MB, ${seconds.toFixed(1)}s → ${after.toFixed(1)}s`,
);
if (size > maxMB || Math.abs(after - seconds) > 1) {
  throw new Error(`The compressed recording didn’t check out; ${input} is unchanged.`);
}
if (!keep && files.length < 2) {
  await rm(input);
  await rename(output, input);
  console.log(`  replaced ${path.basename(input)}`);
}

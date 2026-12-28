/*
 * A small static server for previewing and testing the website. It serves website/ the way
 * Firebase Hosting does with cleanUrls: /vision serves vision.html, /vision.html redirects to
 * /vision, the redirects in firebase.json's site target (such as /app and /login) send people on
 * into the app, and anything else gets 404.html.
 *
 *   npm run website:serve        (http://127.0.0.1:4317)
 */
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { securityHeaders } from '../../scripts/hosting-headers.mjs';

const site = path.resolve(fileURLToPath(new URL('..', import.meta.url)));

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp',
  '.woff2': 'font/woff2',
  '.xml': 'application/xml; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
};

const HIDDEN = /^\/(src|scripts|tests)(\/|$)/;

/**
 * The site's redirects, as firebase.json gives them to Firebase Hosting: an exact source, or one
 * ending in `/:path*`, whose `:path` is carried into the destination.
 */
const REDIRECTS =
  JSON.parse(await readFile(new URL('../../firebase.json', import.meta.url), 'utf8')).hosting.find(
    (target) => target.target === 'site',
  ).redirects ?? [];

function redirectFor(pathname) {
  for (const { source, destination, type } of REDIRECTS) {
    if (source.endsWith('/:path*')) {
      const base = source.slice(0, -'/:path*'.length);
      if (pathname.startsWith(`${base}/`)) {
        return { type, location: destination.replace(':path', pathname.slice(base.length + 1)) };
      }
    } else if (pathname === source) {
      return { type, location: destination };
    }
  }
  return null;
}

async function file(candidate) {
  const full = path.resolve(site, `.${candidate}`);
  if (!full.startsWith(site + path.sep) && full !== site) {
    return null;
  }
  try {
    const info = await stat(full);
    return info.isFile() ? full : null;
  } catch {
    return null;
  }
}

/** Starts the server. `extra(pathname)` can answer extra routes, used by the render script. */
export function serve({ port = 4317, host = '127.0.0.1', extra } = {}) {
  const server = createServer(async (request, response) => {
    const url = new URL(request.url, `http://${host}`);
    let pathname = decodeURIComponent(url.pathname);

    const custom = extra ? await extra(pathname, url) : null;
    if (custom) {
      response.writeHead(200, { 'Content-Type': custom.type ?? TYPES['.html'] });
      response.end(custom.body);
      return;
    }

    const moved = redirectFor(pathname);
    if (moved) {
      response.writeHead(moved.type, { Location: moved.location });
      response.end();
      return;
    }

    if (pathname.endsWith('.html')) {
      const clean = pathname.replace(/(index)?\.html$/, '') || '/';
      response.writeHead(301, { Location: clean + url.search });
      response.end();
      return;
    }

    let found = null;
    if (!HIDDEN.test(pathname)) {
      found =
        (pathname === '/' ? await file('/index.html') : null) ??
        (path.extname(pathname) ? await file(pathname) : null) ??
        (await file(`${pathname.replace(/\/$/, '')}.html`));
    }
    const status = found ? 200 : 404;
    found ??= await file('/404.html');
    if (!found) {
      response.writeHead(404, { 'Content-Type': TYPES['.txt'] });
      response.end('Not found');
      return;
    }
    response.writeHead(status, {
      'Content-Type': TYPES[path.extname(found)] ?? 'application/octet-stream',
      'Cache-Control': 'no-cache',
      // What the live site sends, so a page the policy would break fails here first.
      ...securityHeaders('site'),
    });
    response.end(await readFile(found));
  });

  return new Promise((resolve) => {
    server.listen(port, host, () => {
      const address = server.address();
      resolve({
        url: `http://${host}:${address.port}`,
        close: () => new Promise((done) => server.close(done)),
      });
    });
  });
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const port = Number(process.argv[2]) || 4317;
  const { url } = await serve({ port });
  console.log(`Serving ${site} at ${url}`);
}

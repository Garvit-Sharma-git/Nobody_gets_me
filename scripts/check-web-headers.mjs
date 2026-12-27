/**
 * Run before the web app is deployed (firebase.json), after it's built. The app's
 * Content-Security-Policy names the exact addresses it may reach, so a build that uses another AI
 * Worker or Firebase project would open but fail to sign in or reply. This stops that deploy, and
 * says what to change.
 */
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

import { securityHeaders, sourcesOf } from './hosting-headers.mjs';

/** What the policy is missing for these public settings, in words. */
export function missingFrom(policy, { aiUrl, authDomain }) {
  const missing = [];
  const need = (directive, source, why) => {
    if (!sourcesOf(policy, directive).includes(source)) {
      missing.push(`${directive} needs ${source} (${why})`);
    }
  };
  if (aiUrl) {
    const { origin } = new URL(aiUrl);
    need('connect-src', origin, 'EXPO_PUBLIC_AI_URL');
    need('connect-src', origin.replace(/^http/, 'ws'), 'EXPO_PUBLIC_AI_URL');
  }
  if (authDomain) {
    need('frame-src', `https://${authDomain}`, 'EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN');
  }
  return missing;
}

/** The addresses built into the app, read from the build itself, whichever settings made it. */
export function addressesIn(code) {
  return {
    aiUrl: /\baiUrl:\s*"(https?:[^"]+)"/.exec(code)?.[1],
    authDomain: /\bauthDomain:\s*"([^"]+)"/.exec(code)?.[1],
  };
}

function main() {
  const folder = join('dist', '_expo', 'static', 'js', 'web');
  const code = readdirSync(folder)
    .filter((file) => file.endsWith('.js'))
    .map((file) => readFileSync(join(folder, file), 'utf8'))
    .join('\n');
  const settings = addressesIn(code);
  const problems = missingFrom(securityHeaders('app')['Content-Security-Policy'], settings);
  if (!settings.aiUrl || !settings.authDomain) {
    problems.push('this build has no AI Worker or Firebase address, so it isn’t one for people');
  }
  const page = readFileSync(join('dist', 'index.html'), 'utf8');
  if (/<script(?![^>]*\bsrc=)[^>]*>/.test(page)) {
    problems.push('dist/index.html has an inline script, which the policy refuses');
  }
  if (!readdirSync('dist').includes('down-to-speech.js')) {
    problems.push('dist/down-to-speech.js is missing (public/)');
  }
  if (problems.length > 0) {
    console.error(
      `The web app's Content-Security-Policy in firebase.json:\n- ${problems.join('\n- ')}`,
    );
    process.exit(1);
  }
  console.log('The web app’s Content-Security-Policy covers this build.');
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main();
}

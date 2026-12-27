/**
 * Run before the web app is deployed (firebase.json), after it's built. The app's
 * Content-Security-Policy names the exact addresses it may reach, so a build that uses another AI
 * Worker or Firebase project would open but fail to sign in or reply. This stops that deploy, and
 * says what to change.
 */
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

import { loadProjectEnv } from '@expo/env';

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

function main() {
  // The same .env files, in the same order, as the production build that just ran.
  process.env.NODE_ENV ??= 'production';
  loadProjectEnv(process.cwd(), { silent: true });
  const settings = {
    aiUrl: process.env.EXPO_PUBLIC_AI_URL?.trim(),
    authDomain: process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN?.trim(),
  };
  const problems = missingFrom(securityHeaders('app')['Content-Security-Policy'], settings);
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

import { execFileSync } from 'node:child_process';
import { join } from 'node:path';

/**
 * The check that runs before the web app is deployed. The scripts are plain Node modules, so they
 * run in Node itself.
 */
const root = join(__dirname, '..');
const ask = (code: string) =>
  JSON.parse(
    execFileSync(
      process.execPath,
      [
        '--input-type=module',
        '-e',
        `import { missingFrom } from './scripts/check-web-headers.mjs';
         import { securityHeaders, SECURED } from './scripts/hosting-headers.mjs';
         const policy = securityHeaders('app')['Content-Security-Policy'];
         console.log(JSON.stringify(${code}));`,
      ],
      { cwd: root, encoding: 'utf8' },
    ),
  );

test('a build for the live AI Worker and Firebase project fits the policy', () => {
  expect(
    ask(`missingFrom(policy, {
      aiUrl: 'https://nobody-gets-me-ai.nobody-gets-me-ai.workers.dev/',
      authDomain: 'nobody-gets-me.firebaseapp.com',
    })`),
  ).toEqual([]);
});

test('a build for anywhere else is stopped, saying what the policy needs', () => {
  expect(
    ask(`missingFrom(policy, { aiUrl: 'https://other.example', authDomain: 'other.web.app' })`),
  ).toEqual([
    'connect-src needs https://other.example (EXPO_PUBLIC_AI_URL)',
    'connect-src needs wss://other.example (EXPO_PUBLIC_AI_URL)',
    'frame-src needs https://other.web.app (EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN)',
  ]);
});

test('Firebase’s own sign-in pages are left out, on both sites', () => {
  expect(ask('SECURED')).toBe('!/__/**');
  for (const target of ['site', 'app']) {
    const policy: string = ask(`securityHeaders('${target}')['Content-Security-Policy']`);
    expect(policy).toContain("default-src 'none'");
    expect(policy).not.toMatch(/script-src[^;]*('unsafe-|\*|blob:|data:)/);
  }
});

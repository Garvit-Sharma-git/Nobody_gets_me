import { readFileSync } from 'node:fs';

/**
 * The rule in firebase.json that carries the security headers: everything except Firebase's own
 * pages under /__/, which Google sign-in opens and frames, and which these would break.
 */
export const SECURED = '!/__/**';

/** The security headers Firebase Hosting sends for a target, `site` or `app`, by name. */
export function securityHeaders(target) {
  const config = JSON.parse(readFileSync(new URL('../firebase.json', import.meta.url), 'utf8'));
  const { headers } = config.hosting.find((entry) => entry.target === target);
  const rule = headers.find((entry) => entry.source === SECURED);
  return Object.fromEntries(rule.headers.map(({ key, value }) => [key, value]));
}

/** A policy's sources for one directive, such as `connect-src`. */
export function sourcesOf(policy, directive) {
  const found = policy
    .split(';')
    .map((part) => part.trim().split(/\s+/))
    .find(([name]) => name === directive);
  return found ? found.slice(1) : [];
}

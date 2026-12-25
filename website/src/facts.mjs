/**
 * What the website may say about the product, checked against the product itself. The build reads
 * the free allowance and Plus prices from the app's own src/domain/plans/plans.ts and stops if they
 * ever disagree with the published pricing, so the site can't contradict the app.
 *
 * Everything else here was verified in the repository and the live web app (see docs/website.md):
 * - The web app is live at the address below, with real accounts and the real AI.
 * - Phone apps are not in the App Store or Google Play, so no store badges.
 * - Reading words from a screenshot works only in phone builds, which aren't released: not claimed.
 * - On the web, saved cards and calls are kept in the browser's storage on the device, without the
 *   app's own encryption (phone builds encrypt them): no encryption claim for the web.
 * - Plus can't be bought: no payment provider is connected.
 * - No approved privacy policy, terms or contact address exists yet.
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const plansFile = fileURLToPath(new URL('../../src/domain/plans/plans.ts', import.meta.url));
const plans = readFileSync(plansFile, 'utf8');

function read(pattern, what) {
  const found = plans.match(pattern);
  if (!found) {
    throw new Error(`website/src/facts.mjs: couldn't read ${what} from src/domain/plans/plans.ts`);
  }
  return found[1];
}

const freeSessions = Number(read(/FREE_SESSIONS_PER_MONTH = (\d+)/, 'the free allowance'));
const usd = (amount) => `$${Number(amount).toFixed(2)}`;
const monthly = usd(read(/PLUS_MONTHLY_USD = ([\d.]+)/, 'the monthly price'));
const yearly = usd(read(/PLUS_YEARLY_USD = ([\d.]+)/, 'the yearly price'));

// The published pricing. If the app changes, the website must be changed with it, on purpose.
const PUBLISHED = { freeSessions: 3, monthly: '$5.99', yearly: '$39.99' };
for (const [key, value] of Object.entries({ freeSessions, monthly, yearly })) {
  if (PUBLISHED[key] !== value) {
    throw new Error(
      `website/src/facts.mjs: the app says ${key} is ${value}, the website says ${PUBLISHED[key]}. ` +
        'Update the website and its pricing copy together with the app.',
    );
  }
}

export const FACTS = {
  site: 'https://nobodygetsmee.com',
  name: 'Nobody Gets Me',
  tagline: 'Clarity before you react.',
  /** The live web app; every sign-up and log-in link goes into it. */
  appUrl: 'https://nobody-gets-me-app.web.app',
  signUpPath: '/auth/age',
  logInPath: '/auth/log-in',
  freeSessions,
  monthly,
  yearly,
  /** No payment provider is connected, so Plus can't be bought yet. */
  plusPurchasable: false,
  /** No approved privacy policy, terms of service or contact address exists yet. */
  privacyPolicyApproved: false,
  termsApproved: false,
  contactEmail: null,
  /** The phone apps aren't published in either store. */
  storeListings: { appStore: null, googlePlay: null },
};

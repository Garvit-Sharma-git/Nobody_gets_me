/**
 * What the website may say about the product, checked against the product itself. The build reads
 * the free trial (sessions, replies per chat, call length) and Plus prices from the app's own
 * src/domain/plans/plans.ts and stops if they ever disagree with the published pricing, so the
 * site can't contradict the app.
 *
 * Everything else here was verified in the repository and the live web app (see docs/website.md):
 * - The web app is live at the address below, with real accounts and the real AI.
 * - Phone apps are not in the App Store or Google Play, so no store badges.
 * - Reading words from a screenshot works only in phone builds, which aren't released: not claimed.
 * - On the web, saved cards and calls are encrypted in the browser's storage, under a key made there
 *   that can't be exported (src/infrastructure/storage/encrypted-storage.web.ts): claimed, as this
 *   version of the app and site go live together.
 * - History on every device (opt-in) is end to end encrypted on the device before it's stored with
 *   the account (src/infrastructure/sync/history-keys.ts), on the web too: claimed.
 * - Plus can't be bought: no payment provider is connected.
 * - The privacy policy (effective 1 January 2027) and terms (29 December 2026) are published,
 *   and still want a lawyer's review; the contact address is the owner's choice.
 * - The website counts visits with Google Analytics, only for visitors who allow it (the owner's
 *   choice). The app has none.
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

const freeSessions = Number(read(/FREE_TRIAL_SESSIONS = (\d+)/, 'the free trial sessions'));
const freeReplies = Number(read(/FREE_REPLIES_PER_SESSION = (\d+)/, 'the free replies per chat'));
const freeCallSeconds = Number(read(/FREE_CALL_SECONDS = (\d+)/, 'the free call length'));
const usd = (amount) => `$${Number(amount).toFixed(2)}`;
const monthly = usd(read(/PLUS_MONTHLY_USD = ([\d.]+)/, 'the monthly price'));
const yearly = usd(read(/PLUS_YEARLY_USD = ([\d.]+)/, 'the yearly price'));

// The thinking habits the app can name beside an assumption, from its own list, so the site
// shows exactly those words.
const taxonomyFile = fileURLToPath(
  new URL('../../src/domain/clarity/taxonomy.ts', import.meta.url),
);
const taxonomy = readFileSync(taxonomyFile, 'utf8');
const trapsBlock = taxonomy.slice(taxonomy.indexOf('export const TRAPS'));
const habits = [
  ...trapsBlock
    .slice(0, trapsBlock.indexOf('\n};'))
    .matchAll(/label: '([^']+)',\s*meaning: '([^']+)'/g),
].map(([, name, meaning]) => [name, meaning]);
if (habits.length !== 8) {
  throw new Error(
    `website/src/facts.mjs: expected 8 thinking habits in src/domain/clarity/taxonomy.ts, found ${habits.length}`,
  );
}

// The published pricing. If the app changes, the website must be changed with it, on purpose.
const PUBLISHED = {
  freeSessions: 2,
  freeReplies: 8,
  freeCallSeconds: 120,
  monthly: '$5.99',
  yearly: '$39.99',
};
for (const [key, value] of Object.entries({
  freeSessions,
  freeReplies,
  freeCallSeconds,
  monthly,
  yearly,
})) {
  if (PUBLISHED[key] !== value) {
    throw new Error(
      `website/src/facts.mjs: the app says ${key} is ${value}, the website says ${PUBLISHED[key]}. ` +
        'Update the website and its pricing copy together with the app.',
    );
  }
}

// The privacy address, from the app's own setting, so both always show the same one.
const contact = readFileSync(
  fileURLToPath(new URL('../../src/domain/privacy/contact.ts', import.meta.url)),
  'utf8',
).match(/PRIVACY_CONTACT_EMAIL: string \| null = (?:null|'([^'\s@]+@[^'\s@]+)');/);
if (!contact) {
  throw new Error(
    "website/src/facts.mjs: couldn't read the address in src/domain/privacy/contact.ts",
  );
}

export const FACTS = {
  site: 'https://nobodygetsmee.com',
  name: 'Nobody Gets Me',
  tagline: 'Clarity before you react.',
  /** The live web app; every sign-up and log-in link goes into it. */
  appUrl: 'https://nobody-gets-me-app.web.app',
  signUpPath: '/auth/age',
  logInPath: '/auth/log-in',
  /** Asking for Plus: the app notes it with the account, then goes on to sign-up. */
  requestPlusPath: '/request-plus',
  /** The free trial: Clarity Sessions once per account, never renewed, by chat or call. */
  freeSessions,
  /** The most replies in a free chat before its Clarity Card. */
  freeReplies,
  /** The longest a free call lasts, in seconds and in whole minutes. */
  freeCallSeconds,
  freeCallMinutes: freeCallSeconds / 60,
  monthly,
  yearly,
  /** The thinking habits, [name, meaning], as the app names them. */
  habits,
  /** No payment provider is connected, so Plus can't be bought yet. */
  plusPurchasable: false,
  /** When the published privacy policy and terms took effect. Both still want a lawyer's review. */
  privacyEffective: 'January 1, 2027',
  termsEffective: 'December 29, 2026',
  /** The address the owner chose, set once in src/domain/privacy/contact.ts. */
  contactEmail: contact[1] ?? null,
  /**
   * The Google Analytics measurement ID for this website (G-XXXXXXXXXX), the owner's choice. While
   * it's empty the site has no analytics at all: no consent bar, and nothing loaded from Google.
   */
  analyticsId: 'G-W3TREDGBZ8',
  /** The phone apps aren't published in either store. */
  storeListings: { appStore: null, googlePlay: null },
};

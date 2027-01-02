/**
 * The owner's view of the accounts, for the admin page. It holds only what's already kept about
 * an account on a server: nothing anyone wrote or said is ever there to show.
 */

export type AdminAccount = {
  email: string | null;
  emailConfirmed: boolean;
  /** How they sign in, such as `password` or `google.com`. */
  signInWith: string[];
  disabled: boolean;
  createdAt: string | null;
  lastSignInAt: string | null;
  /** The last time the app was open and signed in. */
  lastActiveAt: string | null;
  age: 'adult' | 'under-18' | 'not-answered';
  onboarded: boolean;
  plusRequestedAt: string | null;
  plan: 'free' | 'plus';
  sessionsUsed: number;
};

export type AdminOverview = {
  asOf: string;
  /** False when there were more accounts than one answer lists. */
  complete: boolean;
  totals: {
    accounts: number;
    active: { day: number; week: number; month: number };
    onboarded: number;
    plusRequests: number;
    subscribers: number;
  };
  accounts: AdminAccount[];
};

export type AdminFilter = 'all' | 'active' | 'plus-requests' | 'subscribers';

const DAY_MS = 86_400_000;
/** "Active" on the page means signed in and open within this many days. */
export const ACTIVE_DAYS = 7;

export function accountsFor(
  overview: AdminOverview,
  filter: AdminFilter,
  now: number,
): AdminAccount[] {
  switch (filter) {
    case 'active':
      return overview.accounts.filter(
        (account) =>
          account.lastActiveAt !== null &&
          now - Date.parse(account.lastActiveAt) <= ACTIVE_DAYS * DAY_MS,
      );
    case 'plus-requests':
      return overview.accounts.filter((account) => account.plusRequestedAt !== null);
    case 'subscribers':
      return overview.accounts.filter((account) => account.plan === 'plus');
    default:
      return overview.accounts;
  }
}

/** How long ago, in a few words: "just now", "3 hours ago", "12 days ago". */
export function ago(moment: string | null, now: number): string {
  const at = moment === null ? Number.NaN : Date.parse(moment);
  if (Number.isNaN(at)) {
    return 'never';
  }
  const minutes = Math.max(0, Math.floor((now - at) / 60_000));
  if (minutes < 2) {
    return 'just now';
  }
  if (minutes < 60) {
    return `${minutes} minutes ago`;
  }
  const hours = Math.floor(minutes / 60);
  if (hours < 24) {
    return hours === 1 ? '1 hour ago' : `${hours} hours ago`;
  }
  const days = Math.floor(hours / 24);
  return days === 1 ? '1 day ago' : `${days} days ago`;
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** A day, as "Dec 29, 2026", in UTC so it reads the same wherever the page is opened. */
export function dayOf(moment: string | null): string {
  const at = moment === null ? Number.NaN : Date.parse(moment);
  if (Number.isNaN(at)) {
    return 'unknown';
  }
  const date = new Date(at);
  return `${MONTHS[date.getUTCMonth()]} ${date.getUTCDate()}, ${date.getUTCFullYear()}`;
}

const SIGN_IN: Record<string, string> = { password: 'Email', 'google.com': 'Google' };

/** How an account signs in, in words. */
export const signInLabel = (account: AdminAccount): string =>
  account.signInWith.map((provider) => SIGN_IN[provider] ?? provider).join(' and ') || 'Unknown';

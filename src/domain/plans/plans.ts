/** Full sessions free every month, so people feel the whole product before paying. */
export const FREE_SESSIONS_PER_MONTH = 3;

export type PlanId = 'plus-monthly' | 'plus-yearly';

/** Plus, in US dollars. The store shows the price in the person's own currency at checkout. */
export const PLUS_MONTHLY_USD = 5.99;
export const PLUS_YEARLY_USD = 39.99;

/** What a year of Plus costs a month, rounded to the cent: $3.33. */
export const yearlyPerMonth = () => Math.round((PLUS_YEARLY_USD / 12) * 100) / 100;

/** How much less a year costs than twelve months, as a whole percentage, rounded down: 44. */
export const yearlySaving = () => Math.floor((1 - PLUS_YEARLY_USD / (PLUS_MONTHLY_USD * 12)) * 100);

const usd = (amount: number) => `$${amount.toFixed(2)}`;

export const PLANS: { id: PlanId; name: string; price: string; detail: string }[] = [
  { id: 'plus-monthly', name: 'Monthly', price: usd(PLUS_MONTHLY_USD), detail: 'a month' },
  {
    id: 'plus-yearly',
    name: 'Yearly',
    price: usd(PLUS_YEARLY_USD),
    detail: `a year, about ${usd(yearlyPerMonth())} a month`,
  },
];

/**
 * What each plan includes, as the app is built today. Plus only changes how many sessions there
 * are: calls, saved cards, search, revisits and "Help me say it" are in Free too, and nothing that
 * isn't built yet is offered. Saved cards and safety help are never locked.
 */
export const FREE_INCLUDES = [
  `${FREE_SESSIONS_PER_MONTH} Clarity Sessions a month`,
  'Chat it through, or talk it out on a call',
  'Save, search and revisit your cards',
  'Help in a crisis, always free',
];
export const PLUS_INCLUDES = ['Unlimited Clarity Sessions', 'Everything in Free'];

/**
 * How many free sessions were used, and in which month, as the phone last knew it. The AI Worker
 * keeps the real count; this only decides what to show. `resetsOn` is the day the server said the
 * free sessions come back, when it said so.
 */
export type PlanUsage = { month: string; used: number; resetsOn?: string | null };

export const monthKey = (date: Date) => `${date.getFullYear()}-${date.getMonth() + 1}`;

/** One more session used. A new month starts the count again. */
export function withSessionUsed(usage: PlanUsage, now = new Date()): PlanUsage {
  return {
    month: monthKey(now),
    used: usage.month === monthKey(now) ? usage.used + 1 : 1,
    resetsOn: usage.month === monthKey(now) ? (usage.resetsOn ?? null) : null,
  };
}

/** The server said this month's free sessions are used up, and maybe when they come back. */
export function withLimitReached(resetsOn: string | null, now = new Date()): PlanUsage {
  return { month: monthKey(now), used: FREE_SESSIONS_PER_MONTH, resetsOn };
}

/** The server's date for the free sessions to come back, if it gave one for this month. */
export function limitResetsOn(usage: PlanUsage, now = new Date()): string | null {
  return usage.month === monthKey(now) ? (usage.resetsOn ?? null) : null;
}

export function freeSessionsLeft(usage: PlanUsage, now = new Date()) {
  return usage.month === monthKey(now)
    ? Math.max(0, FREE_SESSIONS_PER_MONTH - usage.used)
    : FREE_SESSIONS_PER_MONTH;
}

/** The first day of next month, when free sessions come back. */
export function nextReset(now = new Date()): Date {
  return new Date(now.getFullYear(), now.getMonth() + 1, 1);
}

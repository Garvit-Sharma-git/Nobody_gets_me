/**
 * The free trial, once per account, never renewed: two full Clarity Sessions, by chat or call,
 * so people feel the whole product before paying (the owner's decision). Each free chat goes up
 * to FREE_REPLIES_PER_SESSION replies before its card, and each free call lasts up to
 * FREE_CALL_SECONDS. The AI Worker enforces all three; these only decide what the app shows.
 */
export const FREE_TRIAL_SESSIONS = 2;
export const FREE_REPLIES_PER_SESSION = 8;
export const FREE_CALL_SECONDS = 120;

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
 * are and how long they go: calls, saved cards, search, revisits and "Help me say it" are in Free
 * too, and nothing that isn't built yet is offered. Saved cards and safety help are never locked.
 */
export const FREE_INCLUDES = [
  `${FREE_TRIAL_SESSIONS} free Clarity Sessions to try`,
  `Chat it through, or talk it out on a ${FREE_CALL_SECONDS / 60}-minute call`,
  'Save, search and revisit your cards',
  'Help in a crisis, always free',
];
export const PLUS_INCLUDES = [
  'Unlimited Clarity Sessions',
  'Longer chats and calls',
  'Everything in Free',
];

/**
 * How many of the free trial's sessions were used, as the phone last knew it. The AI Worker keeps
 * the real count; this only decides what to show. The trial is once per account, so it never
 * comes back. `month` and `resetsOn` are kept from the monthly count this replaced: `resetsOn` is
 * shown only if the server ever gives a date, which it doesn't for the trial.
 */
export type PlanUsage = { month: string; used: number; resetsOn?: string | null };

export const monthKey = (date: Date) => `${date.getFullYear()}-${date.getMonth() + 1}`;

/** One more of the trial's sessions used. */
export function withSessionUsed(usage: PlanUsage, now = new Date()): PlanUsage {
  return { month: monthKey(now), used: usage.used + 1, resetsOn: usage.resetsOn ?? null };
}

/** The server said the free sessions are used up, with its date if it gave one. */
export function withLimitReached(resetsOn: string | null, now = new Date()): PlanUsage {
  return { month: monthKey(now), used: FREE_TRIAL_SESSIONS, resetsOn };
}

/** The server's date for free sessions to come back, if it ever gave one. */
export function limitResetsOn(usage: PlanUsage): string | null {
  return usage.resetsOn ?? null;
}

export function freeSessionsLeft(usage: PlanUsage) {
  return Math.max(0, FREE_TRIAL_SESSIONS - usage.used);
}

/** Full sessions free every month, so people feel the whole product before paying. */
export const FREE_SESSIONS_PER_MONTH = 3;

export type PlanId = 'plus-monthly' | 'plus-yearly';

export const PLANS: { id: PlanId; name: string; price: string; detail: string }[] = [
  { id: 'plus-monthly', name: 'Monthly', price: '$5.99', detail: 'a month' },
  { id: 'plus-yearly', name: 'Yearly', price: '$39.99', detail: 'a year, about $3.33 a month' },
];

/** What each plan includes. Saved cards and safety help are never locked. */
export const FREE_INCLUDES = [
  `${FREE_SESSIONS_PER_MONTH} clarity sessions a month`,
  'Your saved cards, always',
  'Help in a crisis, always free',
];
export const PLUS_INCLUDES = ['Unlimited clarity sessions', 'Everything in Free'];

/** How many free sessions were used, and in which month. */
export type PlanUsage = { month: string; used: number };

export const monthKey = (date: Date) => `${date.getFullYear()}-${date.getMonth() + 1}`;

/** One more session used. A new month starts the count again. */
export function withSessionUsed(usage: PlanUsage, now = new Date()): PlanUsage {
  return { month: monthKey(now), used: usage.month === monthKey(now) ? usage.used + 1 : 1 };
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

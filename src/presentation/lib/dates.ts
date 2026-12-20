const DAY_MS = 24 * 60 * 60 * 1000;

function startOfDay(date: Date): number {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
}

const daysBetween = (from: Date, to: Date) =>
  Math.round((startOfDay(to) - startOfDay(from)) / DAY_MS);

const shortDate = (date: Date) =>
  date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });

/** "Today", "Yesterday", or a short date such as "Dec 8". */
export function friendlyDate(iso: string, now: Date = new Date()): string {
  const days = daysBetween(new Date(iso), now);
  if (days === 0) {
    return 'Today';
  }
  if (days === 1) {
    return 'Yesterday';
  }
  return shortDate(new Date(iso));
}

/** A day still to come: "today", "tomorrow", "on Tuesday", or "on Dec 21". */
export function friendlyDay(iso: string, now: Date = new Date()): string {
  const date = new Date(iso);
  const days = daysBetween(now, date);
  if (days <= 0) {
    return 'today';
  }
  if (days === 1) {
    return 'tomorrow';
  }
  if (days < 7) {
    return `on ${date.toLocaleDateString('en-US', { weekday: 'long' })}`;
  }
  return `on ${shortDate(date)}`;
}

export type TimeOfDay = 'morning' | 'afternoon' | 'evening';

/** Evening runs through the night, until 5 am. */
export function timeOfDay(now: Date = new Date()): TimeOfDay {
  const hour = now.getHours();
  if (hour >= 5 && hour < 12) {
    return 'morning';
  }
  return hour >= 12 && hour < 17 ? 'afternoon' : 'evening';
}

/** A greeting for the hour. It says nothing about how long it's been since the last visit. */
export function greeting(now: Date = new Date()): string {
  return `Good ${timeOfDay(now)}.`;
}

/** Which heading a saved card sits under in History. */
export function timeGroup(iso: string, now: Date = new Date()): string {
  const days = daysBetween(new Date(iso), now);
  if (days < 7) {
    return 'This week';
  }
  if (days < 30) {
    return 'This month';
  }
  return 'Earlier';
}

/**
 * The evening call: a check-in the person turns on, at a time they pick. Off unless they ask.
 * It rings as a quiet notification that says nothing personal, and every time it can be is well
 * before the 10 pm quiet hours. Answering starts an ordinary call that opens with how the day
 * went; declining asks nothing more.
 */
export type EveningTime = { hour: number; minute: number };

/** What the lock screen shows. Nothing personal, and nothing that plays on missing a day. */
export const EVENING_TEXT = 'Your evening call is here, if you’d like it.';

/** Every half hour from 6 pm to 9:30 pm. */
export const EVENING_TIMES: readonly EveningTime[] = [18, 19, 20, 21].flatMap((hour) => [
  { hour, minute: 0 },
  { hour, minute: 30 },
]);

export const DEFAULT_EVENING_TIME: EveningTime = { hour: 20, minute: 0 };

/** "8:00 pm". */
export function eveningLabel({ hour, minute }: EveningTime): string {
  const twelve = hour % 12 === 0 ? 12 : hour % 12;
  return `${twelve}:${String(minute).padStart(2, '0')} ${hour < 12 ? 'am' : 'pm'}`;
}

export const sameEveningTime = (a: EveningTime, b: EveningTime) =>
  a.hour === b.hour && a.minute === b.minute;

/** A saved time, if it's still one the evening call can ring at. */
export function parseEveningTime(value: unknown): EveningTime | null {
  if (typeof value !== 'object' || value === null) {
    return null;
  }
  const { hour, minute } = value as Partial<EveningTime>;
  const time = EVENING_TIMES.find((item) => item.hour === hour && item.minute === minute);
  return time ? { ...time } : null;
}

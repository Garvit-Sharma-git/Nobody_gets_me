import { REVISIT_OPTIONS } from '@/domain/clarity/taxonomy';
import type { RevisitWhen } from '@/domain/clarity/types';

/**
 * Revisit reminders are the only notifications the app sends, and only when someone asks for
 * one. They never arrive at night, and say nothing personal on the lock screen.
 */
export const REVISIT_TEXT = 'You asked to revisit this today. Would you like to check in?';
const QUIET_FROM = 22;
const QUIET_UNTIL = 8;
const MORNING = 10;

/** The chosen day, at the same time of day, moved to 10 am if that falls between 10 pm and 8 am. */
export function revisitTime(when: RevisitWhen, from = new Date()): Date {
  const at = new Date(from);
  at.setDate(at.getDate() + REVISIT_OPTIONS[when].days);
  if (at.getHours() >= QUIET_FROM || at.getHours() < QUIET_UNTIL) {
    at.setHours(MORNING, 0, 0, 0);
  }
  return at;
}

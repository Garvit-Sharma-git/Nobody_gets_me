import type { EveningTime } from '@/domain/reminders/evening';

/**
 * Reminders on the phone: revisit reminders for a saved card, and the evening call. Each is
 * scheduled only because the person asked for it.
 */
export interface ReminderScheduler {
  /** Asks for permission, once. Returns whether reminders can be sent. */
  allowReminders(): Promise<boolean>;
  /** Returns the reminder's id, or null if it couldn't be set. */
  scheduleRevisit(reflectionId: string, at: Date): Promise<string | null>;
  cancelRevisit(notificationId: string | null | undefined): Promise<void>;
  /** Rings the evening call every day at this time, in place of any earlier one. */
  scheduleEveningCall(at: EveningTime): Promise<boolean>;
  cancelEveningCall(): Promise<void>;
}

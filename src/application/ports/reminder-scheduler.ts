/** Revisit reminders on the phone. Each is scheduled only because the person asked for it. */
export interface ReminderScheduler {
  /** Asks for permission, once. Returns whether reminders can be sent. */
  allowReminders(): Promise<boolean>;
  /** Returns the reminder's id, or null if it couldn't be set. */
  scheduleRevisit(reflectionId: string, at: Date): Promise<string | null>;
  cancelRevisit(notificationId: string | null | undefined): Promise<void>;
}

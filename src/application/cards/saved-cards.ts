import type { ReminderScheduler } from '@/application/ports/reminder-scheduler';
import type { CardsState, Port } from '@/application/ports/state';
import type { Revisit } from '@/domain/cards/types';
import type { RevisitWhen } from '@/domain/clarity/types';
import { revisitTime } from '@/domain/reminders/revisit';

/**
 * What can be done with a saved card where its reminder matters too. Keeping the two together
 * means a reminder never outlives the card it's about.
 */
export function createSavedCards({
  cards,
  scheduler,
}: {
  cards: Port<CardsState>;
  scheduler: Pick<ReminderScheduler, 'allowReminders' | 'scheduleRevisit' | 'cancelRevisit'>;
}) {
  const reminderOf = (id: string) =>
    cards.getState().reflections.find((reflection) => reflection.id === id)?.reminder ?? null;
  const cancelScheduled = (id: string) => scheduler.cancelRevisit(reminderOf(id)?.notificationId);

  /** Cancels what the phone has scheduled. The cards hold the ids, so this comes before clearing them. */
  function cancelAllScheduled(): void {
    for (const { reminder } of cards.getState().reflections) {
      void scheduler.cancelRevisit(reminder?.notificationId);
    }
  }

  return {
    /**
     * Sets a reminder for the day the person picked, in place of any earlier one. Returns whether
     * the phone will notify them; if it won't, the reminder still waits on Home.
     */
    async remind(id: string, when: RevisitWhen): Promise<boolean> {
      const at = revisitTime(when);
      const allowed = await scheduler.allowReminders();
      const notificationId = allowed ? await scheduler.scheduleRevisit(id, at) : null;
      await cancelScheduled(id);
      cards.getState().setReminder(id, { at: at.toISOString(), notificationId });
      return notificationId !== null;
    },

    async cancelReminder(id: string): Promise<void> {
      await cancelScheduled(id);
      cards.getState().setReminder(id, null);
    },

    /** Turns every reminder off and keeps the cards. */
    cancelAllReminders(): void {
      cancelAllScheduled();
      for (const { id, reminder } of cards.getState().reflections) {
        if (reminder) {
          cards.getState().setReminder(id, null);
        }
      }
    },

    /** Adds a look back to the card. The reminder that asked for it is done. */
    lookBack(id: string, revisit: Omit<Revisit, 'at'>, resolved: boolean): void {
      void cancelScheduled(id);
      cards.getState().addRevisit(id, { at: new Date().toISOString(), ...revisit }, resolved);
    },

    remove(id: string): void {
      void cancelScheduled(id);
      cards.getState().remove(id);
    },

    removeAll(): void {
      cancelAllScheduled();
      cards.getState().clear();
    },
  };
}

export type SavedCards = ReturnType<typeof createSavedCards>;

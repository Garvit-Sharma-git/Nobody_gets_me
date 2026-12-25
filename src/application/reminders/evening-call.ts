import type { ReminderScheduler } from '@/application/ports/reminder-scheduler';
import type { Port, PreferencesState } from '@/application/ports/state';
import type { EveningTime } from '@/domain/reminders/evening';

/**
 * Turning the evening call on and off. It's only ever set because the person picked a time, in
 * onboarding or in Settings, and the phone's schedule and the saved setting always change
 * together.
 */
export function createEveningCall({
  scheduler,
  preferences,
}: {
  scheduler: Pick<
    ReminderScheduler,
    'allowReminders' | 'scheduleEveningCall' | 'cancelEveningCall'
  >;
  preferences: Port<Pick<PreferencesState, 'eveningCall' | 'setEveningCall'>>;
}) {
  return {
    /**
     * Rings every day at this time. Returns false, and leaves it off, if the phone won't allow
     * notifications.
     */
    async turnOn(at: EveningTime): Promise<boolean> {
      if (!(await scheduler.allowReminders())) {
        return false;
      }
      if (!(await scheduler.scheduleEveningCall(at))) {
        return false;
      }
      preferences.getState().setEveningCall(at);
      return true;
    },
    turnOff(): void {
      preferences.getState().setEveningCall(null);
      void scheduler.cancelEveningCall();
    },
  };
}

export type EveningCall = ReturnType<typeof createEveningCall>;

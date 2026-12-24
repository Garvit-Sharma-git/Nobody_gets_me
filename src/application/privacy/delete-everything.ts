import type { SavedCards } from '@/application/cards/saved-cards';
import type { LockState, Port } from '@/application/ports/state';

type Clearable = Port<{ clear: () => void }>;
type Resettable = Port<{ reset: () => void }>;

/**
 * Removes everything the app keeps: saved chats, calls, feedback, reminders and the evening call,
 * the app lock, settings, and the chat that's open but not saved, from this phone. Onboarding
 * resets last, because the route guards then take the person back to the start of onboarding.
 *
 * Logging out uses this on its own. "Delete everything" and "Delete my data" first clear how the
 * account set the app up (see `composition/use-cases.ts`), so logging back in starts afresh too.
 */
export function createDeleteEverything(kept: {
  savedCards: Pick<SavedCards, 'removeAll'>;
  calls: Clearable;
  feedback: Clearable;
  plans: Resettable;
  preferences: Resettable;
  lock: Port<Pick<LockState, 'disable'>>;
  chat: Resettable;
  call: Resettable;
  onboarding: Resettable;
  /** Stops the evening call ringing; the setting itself goes with the preferences. */
  cancelEveningCall: () => Promise<void>;
}) {
  return function deleteEverything(): void {
    kept.savedCards.removeAll();
    kept.calls.getState().clear();
    kept.feedback.getState().clear();
    kept.plans.getState().reset();
    void kept.cancelEveningCall();
    kept.preferences.getState().reset();
    // If the keystore can't be reached, the lock stays on; its screen can start this again.
    kept.lock
      .getState()
      .disable()
      .catch(() => {});
    kept.chat.getState().reset();
    kept.call.getState().reset();
    kept.onboarding.getState().reset();
  };
}

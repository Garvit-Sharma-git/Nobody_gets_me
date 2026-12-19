import { useCallsStore } from '@/features/calls/store';
import { useFeedbackStore } from '@/features/feedback/store';
import { useLockStore } from '@/features/lock/store';
import { useOnboardingStore } from '@/features/onboarding/store';
import { usePlansStore } from '@/features/plans/store';
import { usePreferencesStore } from '@/features/preferences/store';
import { callSessionStore, useSessionStore } from '@/features/reflect/session-store';
import { useReflectionsStore } from '@/features/reflections/store';
import { cancelRevisit } from '@/features/revisit/schedule';

/** Cancels every revisit reminder. The saved cards hold their ids, so this comes before clearing them. */
export function cancelAllReminders(): void {
  for (const reflection of useReflectionsStore.getState().reflections) {
    void cancelRevisit(reflection.reminder?.notificationId);
  }
}

/**
 * Removes everything the app keeps: saved chats, calls, feedback, reminders, the app lock,
 * settings, and the chat that's open but not saved. Onboarding resets last, because the route
 * guards then take the person back to the welcome screen.
 */
export function deleteEverything(): void {
  cancelAllReminders();
  useReflectionsStore.getState().clear();
  useCallsStore.getState().clear();
  useFeedbackStore.getState().clear();
  usePlansStore.getState().reset();
  usePreferencesStore.getState().reset();
  void useLockStore.getState().disable();
  useSessionStore.getState().reset();
  callSessionStore.getState().reset();
  useOnboardingStore.getState().reset();
}

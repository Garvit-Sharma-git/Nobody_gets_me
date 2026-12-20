import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';
import { Platform } from 'react-native';

import type { ReminderScheduler } from '@/application/ports/reminder-scheduler';
import { REVISIT_TEXT } from '@/domain/reminders/revisit';

const CHANNEL = 'revisits';

/** Asks for permission, once. Returns whether reminders can be sent. */
export async function allowReminders(): Promise<boolean> {
  try {
    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync(CHANNEL, {
        name: 'Revisit reminders',
        importance: AndroidImportance.DEFAULT,
      });
    }
    const current = await Notifications.getPermissionsAsync();
    if (current.granted) {
      return true;
    }
    const asked = await Notifications.requestPermissionsAsync();
    return asked.granted;
  } catch {
    return false;
  }
}

/** Schedules a reminder for a saved card. Returns its id, or null if it couldn't be set. */
export async function scheduleRevisit(reflectionId: string, at: Date): Promise<string | null> {
  try {
    return await Notifications.scheduleNotificationAsync({
      content: { body: REVISIT_TEXT, data: { revisit: reflectionId } },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date: at,
        channelId: CHANNEL,
      },
    });
  } catch {
    return null;
  }
}

export async function cancelRevisit(notificationId: string | null | undefined): Promise<void> {
  if (!notificationId) {
    return;
  }
  try {
    await Notifications.cancelScheduledNotificationAsync(notificationId);
  } catch {
    // Already shown or gone.
  }
}

/** Lets a reminder that arrives while the app is open still show, quietly. */
export function showRemindersWhileOpen(): void {
  try {
    Notifications.setNotificationHandler({
      handleNotification: async () => ({
        shouldPlaySound: false,
        shouldSetBadge: false,
        shouldShowBanner: true,
        shouldShowList: true,
      }),
    });
  } catch {
    // The web preview has no notifications.
  }
}

/**
 * The last reminder opened. It's kept here because the app's layout goes away and comes back,
 * such as after withdrawing consent, and the phone still hands over the old one.
 */
let handledReminder: string | null = null;

/**
 * Calls back with the card a tapped reminder was about, including the one that launched the app.
 * Returns a way to stop.
 */
export function onReminderOpened(open: (reflectionId: string) => void): () => void {
  // Notifications only exist on phones; the web preview has none.
  if (Platform.OS === 'web') {
    return () => {};
  }
  const handle = (response: Notifications.NotificationResponse | null) => {
    const data = response?.notification.request.content.data;
    // Reminders from before the Clarity Session called themselves check-ins.
    const id = data?.revisit ?? data?.checkIn;
    const key = response?.notification.request.identifier ?? null;
    if (typeof id === 'string' && key !== null && handledReminder !== key) {
      handledReminder = key;
      open(id);
    }
  };
  try {
    handle(Notifications.getLastNotificationResponse());
  } catch {
    // No launch notification to open.
  }
  const subscription = Notifications.addNotificationResponseReceivedListener(handle);
  return () => subscription.remove();
}

export const reminderScheduler: ReminderScheduler = {
  allowReminders,
  scheduleRevisit,
  cancelRevisit,
};

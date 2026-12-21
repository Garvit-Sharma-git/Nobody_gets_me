import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';
import { Platform } from 'react-native';

import type { ReminderScheduler } from '@/application/ports/reminder-scheduler';
import { EVENING_TEXT, type EveningTime } from '@/domain/reminders/evening';
import { REVISIT_TEXT } from '@/domain/reminders/revisit';

const CHANNEL = 'revisits';
const EVENING_CHANNEL = 'evening-call';
/** One evening call at most: scheduling again replaces it. */
const EVENING_ID = 'evening-call';

/** Asks for permission, once. Returns whether reminders can be sent. */
export async function allowReminders(): Promise<boolean> {
  // A browser can't schedule notifications, and its permission prompt can wait forever.
  if (Platform.OS === 'web') {
    return false;
  }
  try {
    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync(CHANNEL, {
        name: 'Revisit reminders',
        importance: AndroidImportance.DEFAULT,
      });
      await Notifications.setNotificationChannelAsync(EVENING_CHANNEL, {
        name: 'Evening call',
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

/** Rings the evening call every day at this time. Returns whether it could be set. */
export async function scheduleEveningCall({ hour, minute }: EveningTime): Promise<boolean> {
  if (Platform.OS === 'web') {
    return false;
  }
  try {
    await Notifications.scheduleNotificationAsync({
      identifier: EVENING_ID,
      content: { body: EVENING_TEXT, data: { eveningCall: true } },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DAILY,
        hour,
        minute,
        channelId: EVENING_CHANNEL,
      },
    });
    return true;
  } catch {
    return false;
  }
}

export async function cancelEveningCall(): Promise<void> {
  try {
    await Notifications.cancelScheduledNotificationAsync(EVENING_ID);
  } catch {
    // Never set, or already gone.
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

/** What a tapped reminder opens. */
export type OpenedReminder = { revisit: string } | { eveningCall: true };

/**
 * Calls back with what a tapped reminder was about, including the one that launched the app: the
 * card a revisit reminder is for, or the evening call. Returns a way to stop.
 */
export function onReminderOpened(open: (reminder: OpenedReminder) => void): () => void {
  // Notifications only exist on phones; the web preview has none.
  if (Platform.OS === 'web') {
    return () => {};
  }
  const handle = (response: Notifications.NotificationResponse | null) => {
    const data = response?.notification.request.content.data;
    // Reminders from before the Clarity Session called themselves check-ins.
    const id = data?.revisit ?? data?.checkIn;
    const evening = data?.eveningCall === true;
    // The evening call keeps one identifier every day, so the day it rang tells them apart.
    const key = response
      ? `${response.notification.request.identifier}@${response.notification.date}`
      : null;
    if ((typeof id === 'string' || evening) && key !== null && handledReminder !== key) {
      handledReminder = key;
      open(typeof id === 'string' ? { revisit: id } : { eveningCall: true });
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
  scheduleEveningCall,
  cancelEveningCall,
};

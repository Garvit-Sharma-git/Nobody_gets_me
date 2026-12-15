import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';
import { Platform } from 'react-native';

import { REVISIT_OPTIONS } from '@/features/reflect/taxonomy';
import type { RevisitWhen } from '@/features/reflect/types';

/**
 * Revisit reminders are the only notifications the app sends, and only when someone asks for
 * one. They never arrive at night, and say nothing personal on the lock screen.
 */
export const REVISIT_TEXT = 'You asked to revisit this today. Would you like to check in?';
const QUIET_FROM = 22;
const QUIET_UNTIL = 8;
const MORNING = 10;
const CHANNEL = 'revisits';

/** The chosen day, at the same time of day, moved to 10 am if that falls between 10 pm and 8 am. */
export function revisitTime(when: RevisitWhen, from = new Date()): Date {
  const at = new Date(from);
  at.setDate(at.getDate() + REVISIT_OPTIONS[when].days);
  if (at.getHours() >= QUIET_FROM || at.getHours() < QUIET_UNTIL) {
    at.setHours(MORNING, 0, 0, 0);
  }
  return at;
}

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

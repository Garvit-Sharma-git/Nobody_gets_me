import * as Notifications from 'expo-notifications';
import { Stack, useRouter } from 'expo-router';
import { useEffect } from 'react';
import { Platform } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';

import { useOnboardingStore } from '@/features/onboarding/store';
import { useStartSession } from '@/features/reflect/use-start-session';
import { useTheme } from '@/hooks/use-theme';

/**
 * The app after onboarding, only reachable once onboarding is complete. The tabs sit at the
 * bottom of this stack; sessions, saved cards and sheets open above them, without the tab bar.
 */
export const unstable_settings = { anchor: '(tabs)' };

/**
 * The last reminder opened. It's kept outside the component because this layout goes away and
 * comes back, such as after withdrawing consent, and the phone still hands over the old one.
 */
let handledReminder: string | null = null;

/** Opens the card a revisit reminder was about, including when it launched the app. */
function useReminderTaps() {
  const router = useRouter();
  useEffect(() => {
    // Notifications only exist on phones; the web preview has none.
    if (Platform.OS === 'web') {
      return;
    }
    const open = (response: Notifications.NotificationResponse | null) => {
      const data = response?.notification.request.content.data;
      // Reminders from before the Clarity Session called themselves check-ins.
      const id = data?.revisit ?? data?.checkIn;
      const key = response?.notification.request.identifier ?? null;
      if (typeof id === 'string' && key !== null && handledReminder !== key) {
        handledReminder = key;
        router.push({ pathname: '/revisit/[id]', params: { id } });
      }
    };
    try {
      open(Notifications.getLastNotificationResponse());
    } catch {
      // No launch notification to open.
    }
    const subscription = Notifications.addNotificationResponseReceivedListener(open);
    return () => subscription.remove();
  }, [router]);
}

/** Opens the chat straight away when onboarding ended with "Start my first session". */
function useFirstSession() {
  const startSession = useStartSession();
  const wanted = useOnboardingStore((state) => state.openFirstSession);
  useEffect(() => {
    if (wanted) {
      useOnboardingStore.getState().clearFirstSession();
      startSession();
    }
  }, [startSession, wanted]);
}

export default function AppLayout() {
  const { colors } = useTheme();
  const reduceMotion = useReducedMotion();
  useReminderTaps();
  useFirstSession();
  const sheet = { presentation: 'modal' } as const;
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: colors.background },
        animation: reduceMotion ? 'fade' : Platform.OS === 'ios' ? 'default' : 'slide_from_right',
      }}>
      <Stack.Screen name="call/live" options={{ gestureEnabled: false }} />
      <Stack.Screen name="session/edit-line" options={sheet} />
      <Stack.Screen name="session/edit-card" options={sheet} />
      <Stack.Screen name="revisit/[id]" options={sheet} />
      <Stack.Screen name="say-it" options={sheet} />
      <Stack.Screen name="feedback" options={sheet} />
      <Stack.Screen name="plans" options={sheet} />
      <Stack.Screen name="app-lock" options={sheet} />
    </Stack>
  );
}

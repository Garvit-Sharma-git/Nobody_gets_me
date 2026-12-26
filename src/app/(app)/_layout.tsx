import { Stack, useRouter } from 'expo-router';
import { useEffect } from 'react';
import { Platform } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';

import { onReminderOpened } from '@/composition/device';
import { useOnboardingStore } from '@/composition/stores';
import { ENABLE_PLUS_PURCHASES } from '@/config/features';
import { VOICE_SHEET_OPTIONS } from '@/presentation/features/calls/components/voice-sheet';
import { useStartSession } from '@/presentation/features/reflect/use-start-session';
import { useHistorySync } from '@/presentation/features/sync/use-history-sync';
import { useTheme } from '@/presentation/hooks/use-theme';

/**
 * The app after onboarding, only reachable once onboarding is complete. The tabs sit at the
 * bottom of this stack; sessions, saved cards and sheets open above them, without the tab bar.
 */
export const unstable_settings = { anchor: '(tabs)' };

/**
 * Opens what a tapped reminder was about, including when it launched the app: the card a revisit
 * reminder is for, or the evening call, ringing.
 */
function useReminderTaps() {
  const router = useRouter();
  useEffect(
    () =>
      onReminderOpened((reminder) =>
        'revisit' in reminder
          ? router.push({ pathname: '/revisit/[id]', params: { id: reminder.revisit } })
          : router.push('/call/incoming'),
      ),
    [router],
  );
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
  useHistorySync();
  const sheet = { presentation: 'modal' } as const;
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: colors.background },
        animation: reduceMotion ? 'fade' : Platform.OS === 'ios' ? 'default' : 'slide_from_right',
      }}>
      <Stack.Screen name="call/index" options={VOICE_SHEET_OPTIONS} />
      <Stack.Screen name="call/voice" options={VOICE_SHEET_OPTIONS} />
      <Stack.Screen name="call/live" options={{ gestureEnabled: false }} />
      <Stack.Screen name="call/incoming" options={{ animation: 'fade' }} />
      <Stack.Screen name="session/edit-line" options={sheet} />
      <Stack.Screen name="session/edit-card" options={sheet} />
      <Stack.Screen name="revisit/[id]" options={sheet} />
      <Stack.Screen name="say-it" options={sheet} />
      <Stack.Screen name="pause" options={sheet} />
      <Stack.Screen name="feedback" options={sheet} />
      {/* Kept for when Plus can be bought; until then a link to it lands on Home. */}
      <Stack.Protected guard={ENABLE_PLUS_PURCHASES} redirectTo={{ name: '(tabs)' }}>
        <Stack.Screen name="plans" options={sheet} />
      </Stack.Protected>
      <Stack.Screen name="personalize" options={sheet} />
      <Stack.Screen name="app-lock" options={sheet} />
      <Stack.Screen name="history-sync" options={sheet} />
    </Stack>
  );
}

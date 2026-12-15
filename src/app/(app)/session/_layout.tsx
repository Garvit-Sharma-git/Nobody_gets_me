import { Stack } from 'expo-router';
import { useEffect } from 'react';
import { Platform } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';

import { useSessionStore } from '@/features/reflect/session-store';
import { useTheme } from '@/hooks/use-theme';

/**
 * The Clarity Session: one calm step per screen. The session lives exactly as long as these
 * screens do, so closing it in any way forgets everything that wasn't saved.
 */
export default function SessionLayout() {
  const { colors } = useTheme();
  const reduceMotion = useReducedMotion();

  useEffect(() => () => useSessionStore.getState().reset(), []);

  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: colors.background },
        animation: reduceMotion ? 'fade' : Platform.OS === 'ios' ? 'default' : 'slide_from_right',
      }}>
      <Stack.Screen name="edit-line" options={{ presentation: 'modal' }} />
      <Stack.Screen name="edit-card" options={{ presentation: 'modal' }} />
    </Stack>
  );
}

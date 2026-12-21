import { Stack } from 'expo-router';
import { Platform } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';

import { useOnboardingStore } from '@/composition/stores';
import { isPromiseKept } from '@/domain/onboarding/steps';
import { PRIVACY_NOTICE_VERSION } from '@/domain/privacy/notice';
import { useTheme } from '@/presentation/hooks/use-theme';

export default function OnboardingLayout() {
  const { colors } = useTheme();
  const reduceMotion = useReducedMotion();
  const promiseKept = useOnboardingStore((state) => isPromiseKept(state, PRIVACY_NOTICE_VERSION));

  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: colors.background },
        // Forward moves in from the right and back returns the same way.
        // With reduced motion, steps cross-fade instead of sliding.
        animation: reduceMotion ? 'fade' : Platform.OS === 'ios' ? 'default' : 'slide_from_right',
      }}>
      {/* iOS 26 and later go back on a swipe from anywhere, which would steal a card swiped to
          the right. Here only the screen's edge and the back button go back. */}
      <Stack.Screen name="try" options={{ fullScreenGestureEnabled: false }} />
      {/* Nothing is asked before the promise, even from a link straight to a later step. */}
      <Stack.Protected guard={promiseKept} redirectTo={{ name: 'index' }}>
        <Stack.Screen name="preferences" />
        <Stack.Screen name="habit" />
        <Stack.Screen name="evening" />
        <Stack.Screen name="ready" />
      </Stack.Protected>
    </Stack>
  );
}

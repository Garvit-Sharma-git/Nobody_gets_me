import { Stack } from 'expo-router';
import { Platform } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';

import { useOnboardingStore } from '@/composition/stores';
import { ENABLE_PLUS_PURCHASES } from '@/config/features';
import { isPromiseKept } from '@/domain/onboarding/steps';
import { CONSENT_STILL_VALID_FROM } from '@/domain/privacy/notice';
import { useTheme } from '@/presentation/hooks/use-theme';

export default function OnboardingLayout() {
  const { colors } = useTheme();
  const reduceMotion = useReducedMotion();
  const promiseKept = useOnboardingStore((state) => isPromiseKept(state, CONSENT_STILL_VALID_FROM));

  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: colors.background },
        // Forward moves in from the right and back returns the same way.
        // With reduced motion, steps cross-fade instead of sliding.
        animation: reduceMotion ? 'fade' : Platform.OS === 'ios' ? 'default' : 'slide_from_right',
      }}>
      {/* Nothing is asked before the promise, even from a link straight to a later step. */}
      <Stack.Protected guard={promiseKept} redirectTo={{ name: 'index' }}>
        <Stack.Screen name="preferences" />
        <Stack.Screen name="support" />
        <Stack.Screen name="preview" />
        <Stack.Screen name="evening" />
        <Stack.Screen name="ready" />
      </Stack.Protected>
      {/* Kept for when Plus can be bought; not part of onboarding, and closed until then. */}
      <Stack.Protected guard={promiseKept && ENABLE_PLUS_PURCHASES} redirectTo={{ name: 'index' }}>
        <Stack.Screen name="plus" />
      </Stack.Protected>
    </Stack>
  );
}

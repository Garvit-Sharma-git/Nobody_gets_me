import { Stack } from 'expo-router';
import { Platform } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';

import { useOnboardingStore } from '@/composition/stores';
import { useTheme } from '@/presentation/hooks/use-theme';

/**
 * Before an account: the hook, the age step, a quick exercise, then signing up; or logging in.
 * The exercise and sign-up come only after the age step, so nobody under 18 ever gives an email.
 */
export default function AuthLayout() {
  const { colors } = useTheme();
  const reduceMotion = useReducedMotion();
  const ageChecked = useOnboardingStore((state) => state.adultConfirmedAt !== null);
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: colors.background },
        animation: reduceMotion ? 'fade' : Platform.OS === 'ios' ? 'default' : 'slide_from_right',
      }}>
      <Stack.Protected guard={ageChecked} redirectTo={{ name: 'age' }}>
        <Stack.Screen name="try" />
        <Stack.Screen name="sign-up" />
      </Stack.Protected>
    </Stack>
  );
}

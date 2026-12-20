import { Stack } from 'expo-router';
import { Platform } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';

import { useOnboardingStore } from '@/composition/stores';
import { useTheme } from '@/presentation/hooks/use-theme';

/**
 * Signing up or logging in, before onboarding. Sign-up asks for a birth month and year first,
 * so nobody under 18 ever gives an email.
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
        <Stack.Screen name="sign-up" />
      </Stack.Protected>
    </Stack>
  );
}

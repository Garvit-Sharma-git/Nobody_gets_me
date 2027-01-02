import { QueryClientProvider } from '@tanstack/react-query';
import { useFonts } from 'expo-font';
import { DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { StyleSheet } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import { auth } from '@/composition/auth';
import { queryClient } from '@/composition/backend';
import { showRemindersWhileOpen } from '@/composition/device';
import { useLockStore, useOnboardingStore, useReflectionsStore } from '@/composition/stores';
import type { AppStatus } from '@/domain/onboarding/types';
import { LaunchCover } from '@/presentation/components/launch-cover';
import { LockGate } from '@/presentation/features/lock/components/lock-gate';
import { useAppStatus } from '@/presentation/hooks/use-app-status';
import { useAuthLoaded } from '@/presentation/hooks/use-auth';
import { useHydrated } from '@/presentation/hooks/use-hydrated';
import { useTheme } from '@/presentation/hooks/use-theme';
import { fontAssets } from '@/presentation/theme/fonts';

// Keep the splash screen up until fonts and saved progress are ready, so the first frame
// people see is the right screen, in the right typeface, with no flicker. `LaunchCover` hides it.
SplashScreen.preventAutoHideAsync().catch(() => {});

// A revisit reminder that arrives while the app is open still shows, quietly.
showRemindersWhileOpen();

/**
 * Where each status starts, by route name, so a guarded group is replaced in the same render.
 * Every guard names one explicitly: without it, Expo Router falls back to the first available
 * route, which would open the help sheet.
 */
const ENTRY_ROUTE = {
  ready: { name: '(app)' },
  'signed-out': { name: 'auth' },
  onboarding: { name: 'onboarding' },
  blocked: { name: 'not-for-you' },
} as const satisfies Record<AppStatus, { name: string }>;

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts(fontAssets);
  const onboardingHydrated = useHydrated(useOnboardingStore);
  const reflectionsHydrated = useHydrated(useReflectionsStore);
  const lockLoaded = useLockStore((state) => state.loaded);
  const authLoaded = useAuthLoaded();
  const hydrated = onboardingHydrated && reflectionsHydrated && lockLoaded && authLoaded;
  const status = useAppStatus();
  const { colors } = useTheme();
  const [firstScreenUp, setFirstScreenUp] = useState(false);
  const ready = hydrated && (fontsLoaded || fontError !== null);

  // The lock is read before anything shows, so a locked app never flashes its content.
  // So is the saved session, so a signed-in person never glimpses the sign-in screen.
  useEffect(() => {
    void useLockStore.getState().load();
    void auth.load();
  }, []);

  if (!ready) {
    return null;
  }

  const entry = ENTRY_ROUTE[status];
  const navigationTheme = {
    ...DefaultTheme,
    colors: {
      ...DefaultTheme.colors,
      primary: colors.primary,
      background: colors.background,
      card: colors.surface,
      text: colors.text,
      border: colors.border,
    },
  };

  return (
    <GestureHandlerRootView style={styles.root}>
      <QueryClientProvider client={queryClient}>
        <ThemeProvider value={navigationTheme}>
          <Stack
            screenListeners={{ transitionEnd: () => setFirstScreenUp(true) }}
            screenOptions={{
              headerShown: false,
              animation: 'fade',
              contentStyle: { backgroundColor: colors.background },
            }}>
            {/* Exactly one of these groups is available at a time. */}
            <Stack.Protected guard={status === 'ready'} redirectTo={entry}>
              <Stack.Screen name="(app)" />
            </Stack.Protected>
            <Stack.Protected guard={status === 'signed-out'} redirectTo={entry}>
              <Stack.Screen name="auth" />
            </Stack.Protected>
            <Stack.Protected guard={status === 'onboarding'} redirectTo={entry}>
              <Stack.Screen name="onboarding" />
            </Stack.Protected>
            <Stack.Protected guard={status === 'blocked'} redirectTo={entry}>
              <Stack.Screen name="not-for-you" />
            </Stack.Protected>

            {/* Always available, so help is one tap away from any screen. */}
            <Stack.Screen
              name="help"
              options={{
                presentation: 'formSheet',
                sheetAllowedDetents: [0.62, 1],
                sheetGrabberVisible: true,
                sheetCornerRadius: 24,
              }}
            />
            <Stack.Screen name="privacy-notice" options={{ presentation: 'modal' }} />
            <Stack.Screen name="your-data" options={{ presentation: 'modal' }} />
            {/* The website's Request for Plus: notes it, then goes on to sign-up or Home. */}
            <Stack.Screen name="request-plus" options={{ animation: 'none' }} />
            {/* The owner's list of accounts, opened by its address. The AI Worker decides who sees it. */}
            <Stack.Screen name="admin" />
          </Stack>
          <LockGate />
          <StatusBar style="dark" />
          {/* After the status bar, because the last one mounted sets its colour. */}
          <LaunchCover firstScreenUp={firstScreenUp} />
        </ThemeProvider>
      </QueryClientProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
});

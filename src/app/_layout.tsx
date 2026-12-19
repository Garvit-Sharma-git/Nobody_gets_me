import { QueryClientProvider } from '@tanstack/react-query';
import { useFonts } from 'expo-font';
import * as Notifications from 'expo-notifications';
import { DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { StyleSheet } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import { LaunchCover } from '@/components/launch-cover';
import { LockGate } from '@/features/lock/components/lock-gate';
import { useLockStore } from '@/features/lock/store';
import { useAppStatus, useOnboardingHydrated } from '@/features/onboarding/store';
import { useReflectionsStore } from '@/features/reflections/store';
import { useHydrated } from '@/hooks/use-hydrated';
import type { AppStatus } from '@/features/onboarding/types';
import { useTheme } from '@/hooks/use-theme';
import { queryClient } from '@/lib/query-client';
import { fontAssets } from '@/theme/fonts';

// Keep the splash screen up until fonts and saved progress are ready, so the first frame
// people see is the right screen, in the right typeface, with no flicker. `LaunchCover` hides it.
SplashScreen.preventAutoHideAsync().catch(() => {});

// A revisit reminder that arrives while the app is open still shows, quietly.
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

/**
 * Where each status starts, by route name, so a guarded group is replaced in the same render.
 * Every guard names one explicitly: without it, Expo Router falls back to the first available
 * route, which would open the help sheet.
 */
const ENTRY_ROUTE = {
  ready: { name: '(app)' },
  onboarding: { name: 'onboarding' },
  blocked: { name: 'not-for-you' },
} as const satisfies Record<AppStatus, { name: string }>;

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts(fontAssets);
  const onboardingHydrated = useOnboardingHydrated();
  const reflectionsHydrated = useHydrated(useReflectionsStore);
  const lockLoaded = useLockStore((state) => state.loaded);
  const hydrated = onboardingHydrated && reflectionsHydrated && lockLoaded;
  const status = useAppStatus();
  const { colors } = useTheme();
  const [firstScreenUp, setFirstScreenUp] = useState(false);
  const ready = hydrated && (fontsLoaded || fontError !== null);

  // The lock is read before anything shows, so a locked app never flashes its content.
  useEffect(() => {
    void useLockStore.getState().load();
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

import { useEffect, useState } from 'react';
import { Keyboard, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { logOut } from '@/composition/auth';
import { useLockStore } from '@/composition/stores';
import { ConfirmButton } from '@/presentation/components/confirm-button';
import { EmojiBadge } from '@/presentation/components/emoji-badge';
import { Icon } from '@/presentation/components/icon';
import { PressableScale } from '@/presentation/components/pressable-scale';
import { ThemedText } from '@/presentation/components/themed-text';
import { PinPad } from '@/presentation/features/lock/components/pin-pad';
import { usePinWait } from '@/presentation/features/lock/use-pin-wait';
import { useTheme } from '@/presentation/hooks/use-theme';
import { haptic } from '@/presentation/lib/haptics';
import { spacing } from '@/presentation/theme/tokens';

/**
 * Covers the whole app until the PIN, or a fingerprint or face, unlocks it. Nobody can read a
 * forgotten PIN back, so the way out is to log out, which clears this phone.
 */
export function LockScreen() {
  const { colors } = useTheme();
  const biometrics = useLockStore((state) => state.biometrics);
  const tryPin = useLockStore((state) => state.tryPin);
  const tryBiometrics = useLockStore((state) => state.tryBiometrics);
  const [attempt, setAttempt] = useState(0);
  const wait = usePinWait();
  const insets = useSafeAreaInsets();

  // Nothing typed underneath stays on show.
  useEffect(() => Keyboard.dismiss(), []);

  useEffect(() => {
    if (biometrics) {
      void tryBiometrics();
    }
  }, [biometrics, tryBiometrics]);

  return (
    <View
      testID="lock-screen"
      accessibilityViewIsModal
      style={[
        StyleSheet.absoluteFill,
        styles.screen,
        {
          backgroundColor: colors.background,
          paddingBottom: insets.bottom,
          paddingTop: insets.top,
        },
      ]}>
      <View style={styles.top}>
        <EmojiBadge emoji="🔒" tint="mint" />
        <ThemedText variant="title" accessibilityRole="header">
          Welcome back
        </ThemedText>
        <ThemedText color="textMuted">Enter your PIN</ThemedText>
      </View>
      <PinPad
        attempt={attempt}
        disabled={wait !== null}
        error={wait ?? (attempt > 0 ? 'That PIN didn’t match. Try again.' : null)}
        onComplete={async (pin) => {
          if (await tryPin(pin)) {
            haptic('success');
          } else {
            setAttempt((count) => count + 1);
          }
        }}
        extraKey={
          biometrics ? (
            <PressableScale
              testID="unlock-biometrics"
              accessibilityRole="button"
              accessibilityLabel="Unlock with fingerprint or face"
              pressedScale={0.9}
              onPress={() => void tryBiometrics()}
              style={styles.bio}>
              <Icon name="finger-print" size={28} color="primary" />
            </PressableScale>
          ) : null
        }
      />
      <ConfirmButton
        testID="forgot-pin"
        variant="quiet"
        label="Forgot your PIN?"
        confirmLabel="Tap again to log out and clear this phone"
        onConfirm={() => void logOut()}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    alignItems: 'center',
    gap: spacing.xl,
    justifyContent: 'center',
    zIndex: 10,
  },
  top: {
    alignItems: 'center',
    gap: spacing.sm,
  },
  bio: {
    alignItems: 'center',
    height: 72,
    justifyContent: 'center',
    width: 72,
  },
});

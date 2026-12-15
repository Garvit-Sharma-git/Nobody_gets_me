import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { EmojiBadge } from '@/components/emoji-badge';
import { Icon } from '@/components/icon';
import { PressableScale } from '@/components/pressable-scale';
import { ThemedText } from '@/components/themed-text';
import { PinPad } from '@/features/lock/components/pin-pad';
import { useLockStore } from '@/features/lock/store';
import { useTheme } from '@/hooks/use-theme';
import { haptic } from '@/lib/haptics';
import { spacing } from '@/theme/tokens';

/** Covers the whole app until the PIN, or a fingerprint or face, unlocks it. */
export function LockScreen() {
  const { colors } = useTheme();
  const biometrics = useLockStore((state) => state.biometrics);
  const tryPin = useLockStore((state) => state.tryPin);
  const tryBiometrics = useLockStore((state) => state.tryBiometrics);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (biometrics) {
      void tryBiometrics();
    }
  }, [biometrics, tryBiometrics]);

  return (
    <SafeAreaView
      testID="lock-screen"
      style={[StyleSheet.absoluteFill, styles.screen, { backgroundColor: colors.background }]}>
      <View style={styles.top}>
        <EmojiBadge emoji="🔒" tint="mint" />
        <ThemedText variant="title" accessibilityRole="header">
          Welcome back
        </ThemedText>
        <ThemedText color="textMuted">Enter your PIN</ThemedText>
      </View>
      <PinPad
        attempt={attempt}
        error={attempt > 0 ? 'That PIN didn’t match. Try again.' : null}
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
    </SafeAreaView>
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

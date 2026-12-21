import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { useLockStore } from '@/composition/stores';
import { AppScreen } from '@/presentation/components/app-screen';
import { EmojiBadge } from '@/presentation/components/emoji-badge';
import { IconButton } from '@/presentation/components/icon-button';
import { ThemedText } from '@/presentation/components/themed-text';
import { PinPad } from '@/presentation/features/lock/components/pin-pad';
import { PinSetup } from '@/presentation/features/lock/components/pin-setup';
import { usePinWait } from '@/presentation/features/lock/use-pin-wait';
import { spacing } from '@/presentation/theme/tokens';

/** Turns the app lock on with a new PIN, or off after the current PIN is entered. */
export default function AppLockScreen() {
  const router = useRouter();
  const { mode } = useLocalSearchParams<{ mode?: string }>();
  const enable = useLockStore((state) => state.enable);
  const disable = useLockStore((state) => state.disable);
  const tryPin = useLockStore((state) => state.tryPin);
  const [attempt, setAttempt] = useState(0);
  const wait = usePinWait();
  const turningOff = mode === 'off';

  return (
    <AppScreen left={<IconButton icon="close" label="Close" onPress={() => router.back()} />}>
      <View style={styles.top}>
        <EmojiBadge emoji={turningOff ? '🔓' : '🔒'} tint="mint" />
        <ThemedText variant="title" accessibilityRole="header" style={styles.centered}>
          {turningOff ? 'Turn off app lock' : 'Set an app lock'}
        </ThemedText>
      </View>
      {turningOff ? (
        <View style={styles.pad}>
          <ThemedText color="textMuted">Enter your PIN</ThemedText>
          <PinPad
            attempt={attempt}
            disabled={wait !== null}
            error={wait ?? (attempt > 0 ? 'That PIN didn’t match. Try again.' : null)}
            onComplete={async (pin) => {
              if (await tryPin(pin)) {
                await disable();
                router.back();
              } else {
                setAttempt((count) => count + 1);
              }
            }}
          />
        </View>
      ) : (
        <PinSetup
          onDone={async (pin, biometrics) => {
            await enable(pin, biometrics);
            router.back();
          }}
        />
      )}
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  top: {
    alignItems: 'center',
    gap: spacing.sm,
  },
  centered: {
    textAlign: 'center',
  },
  pad: {
    alignItems: 'center',
    gap: spacing.md,
  },
});

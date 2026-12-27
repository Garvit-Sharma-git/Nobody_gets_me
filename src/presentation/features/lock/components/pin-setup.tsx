import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { canUseBiometrics } from '@/composition/device';
import { ThemedText } from '@/presentation/components/themed-text';
import { Toggle } from '@/presentation/components/toggle';
import { PinPad } from '@/presentation/features/lock/components/pin-pad';
import { useTheme } from '@/presentation/hooks/use-theme';
import { radius, spacing } from '@/presentation/theme/tokens';

/** Choose a PIN, then type it again. Offers fingerprint or face unlock when the phone has it. */
export function PinSetup({
  onDone,
}: {
  onDone: (pin: string, biometrics: boolean) => void | Promise<void>;
}) {
  const { colors } = useTheme();
  const [first, setFirst] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [hasBiometrics, setHasBiometrics] = useState(false);
  const [biometrics, setBiometrics] = useState(true);

  useEffect(() => {
    canUseBiometrics().then(setHasBiometrics);
  }, []);

  return (
    <View style={styles.wrap}>
      <ThemedText testID="pin-setup-step" color="textMuted">
        {first ? 'Type it again to confirm' : 'Choose a 4-digit PIN'}
      </ThemedText>
      <PinPad
        attempt={attempt}
        error={attempt > 0 && first === null ? 'Those didn’t match. Choose a PIN again.' : null}
        onComplete={(pin) => {
          if (first === null) {
            setFirst(pin);
          } else if (pin === first) {
            return onDone(pin, hasBiometrics && biometrics);
          } else {
            setFirst(null);
            setAttempt((count) => count + 1);
          }
        }}
      />
      {hasBiometrics ? (
        <View style={[styles.row, { backgroundColor: colors.surface }]}>
          <ThemedText variant="label" style={styles.flex}>
            Also unlock with fingerprint or face
          </ThemedText>
          <Toggle
            accessibilityLabel="Also unlock with fingerprint or face"
            value={biometrics}
            onValueChange={setBiometrics}
          />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    alignItems: 'center',
    gap: spacing.md,
  },
  row: {
    alignItems: 'center',
    alignSelf: 'stretch',
    borderRadius: radius.lg,
    flexDirection: 'row',
    gap: spacing.md,
    minHeight: 56,
    paddingHorizontal: spacing.md,
  },
  flex: {
    flex: 1,
  },
});

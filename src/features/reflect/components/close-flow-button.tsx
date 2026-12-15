import { useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet } from 'react-native';

import { Icon } from '@/components/icon';
import { PressableScale } from '@/components/pressable-scale';
import { ThemedText } from '@/components/themed-text';
import { useSequence } from '@/hooks/use-sequence';
import { useTheme } from '@/hooks/use-theme';
import { radius, spacing } from '@/theme/tokens';

/**
 * The X on every step of a Clarity Session: one tap straight home, from anywhere. Once the
 * person has written something, the first tap asks "Leave?" and the second leaves, so a stray
 * tap never throws their words away. It disarms itself after a few seconds.
 */
export function CloseFlowButton({ confirm }: { confirm: boolean }) {
  const router = useRouter();
  const { colors } = useTheme();
  const [armed, setArmed] = useState(false);

  useSequence(armed, (schedule) => schedule(() => setArmed(false), 4000));

  const leave = () => {
    setArmed(false);
    router.dismissTo('/');
  };

  return (
    <PressableScale
      testID="close-flow"
      accessibilityRole="button"
      accessibilityLabel={armed ? 'Leave without saving' : 'Close'}
      accessibilityHint={armed ? 'Tap again to leave. Nothing you wrote is kept.' : undefined}
      hitSlop={8}
      pressedScale={0.9}
      onPress={() => (armed || !confirm ? leave() : setArmed(true))}
      style={[
        styles.button,
        armed
          ? { backgroundColor: colors.surface, borderColor: colors.danger }
          : { backgroundColor: colors.surfaceMuted, borderColor: 'transparent', width: 40 },
      ]}>
      {armed ? (
        <ThemedText variant="label" color="danger">
          Leave?
        </ThemedText>
      ) : (
        <Icon name="close" size={22} />
      )}
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  button: {
    alignItems: 'center',
    borderRadius: radius.pill,
    borderWidth: 1.5,
    height: 40,
    justifyContent: 'center',
    paddingHorizontal: spacing.md,
  },
});

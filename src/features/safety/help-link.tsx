import { useRouter } from 'expo-router';
import { StyleSheet } from 'react-native';

import { PressableScale } from '@/components/pressable-scale';
import { ThemedText } from '@/components/themed-text';
import { minTouchTarget, spacing } from '@/theme/tokens';

/** Opens the crisis helplines. Sits top right on every full screen, never behind a paywall. */
export function HelpLink() {
  const router = useRouter();
  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel="Need help now?"
      accessibilityHint="Shows crisis helplines you can call"
      hitSlop={8}
      onPress={() => router.push('/help')}
      style={styles.link}>
      <ThemedText variant="label" color="primary">
        Need help?
      </ThemedText>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  link: {
    justifyContent: 'center',
    minHeight: minTouchTarget,
    paddingHorizontal: spacing.xs,
  },
});

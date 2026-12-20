import { useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { Icon } from '@/presentation/components/icon';
import { PressableScale } from '@/presentation/components/pressable-scale';
import { ThemedText } from '@/presentation/components/themed-text';
import { BreathingCat } from '@/presentation/features/pause/components/breathing-cat';
import { useTheme } from '@/presentation/hooks/use-theme';
import { elevation, radius, spacing } from '@/presentation/theme/tokens';

export const HOME_BADGE = 56;

/** Home's way into the one-minute pause. The cat sits still here; it breathes on the pause. */
export function PauseCard() {
  const router = useRouter();
  const { colors } = useTheme();
  return (
    <PressableScale
      testID="open-pause"
      accessibilityRole="button"
      accessibilityLabel="One-minute pause"
      accessibilityHint="Breathe along slowly for a minute"
      onPress={() => router.push('/pause')}
      style={[styles.card, { backgroundColor: colors.surface, boxShadow: elevation.raised }]}>
      <View style={[styles.badge, { backgroundColor: colors.mint }]}>
        <BreathingCat size={HOME_BADGE - spacing.sm} />
      </View>
      <View style={styles.copy}>
        <ThemedText variant="label">One-minute pause</ThemedText>
        <ThemedText variant="caption" color="textMuted">
          Breathe along before you reply.
        </ThemedText>
      </View>
      <Icon name="chevron-forward" size={18} color="textMuted" />
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  card: {
    alignItems: 'center',
    borderRadius: radius.lg,
    flexDirection: 'row',
    gap: spacing.md,
    padding: spacing.md,
  },
  badge: {
    alignItems: 'center',
    borderRadius: radius.pill,
    height: HOME_BADGE,
    justifyContent: 'center',
    overflow: 'hidden',
    width: HOME_BADGE,
  },
  copy: {
    flex: 1,
    gap: 2,
  },
});

import { useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { useReflectionsStore } from '@/composition/stores';
import { dueRevisits } from '@/domain/cards/progress';
import { Icon } from '@/presentation/components/icon';
import { PressableScale } from '@/presentation/components/pressable-scale';
import { ThemedText } from '@/presentation/components/themed-text';
import { useTheme } from '@/presentation/hooks/use-theme';
import { radius, spacing } from '@/presentation/theme/tokens';

/**
 * A revisit the person asked for, in case the notification was missed or turned off. It asks
 * about their own situation, never about the app.
 */
export function RevisitBanner() {
  const router = useRouter();
  const { colors } = useTheme();
  const reflections = useReflectionsStore((state) => state.reflections);
  const first = dueRevisits(reflections)[0];
  if (!first) {
    return null;
  }
  return (
    <PressableScale
      testID="revisit-banner"
      accessibilityRole="button"
      accessibilityLabel={`You asked to revisit ${first.title} today. Would you like to check in?`}
      onPress={() => router.push({ pathname: '/revisit/[id]', params: { id: first.id } })}
      style={[styles.banner, { backgroundColor: colors.butter }]}>
      <View style={[styles.icon, { backgroundColor: colors.surface }]}>
        <Icon name="time-outline" size={20} color="primary" />
      </View>
      <View style={styles.text}>
        <ThemedText variant="label">You asked to revisit this today</ThemedText>
        <ThemedText variant="caption" color="textMuted" numberOfLines={1}>
          {first.title} · Would you like to check in?
        </ThemedText>
      </View>
      <Icon name="chevron-forward" size={18} color="textMuted" />
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  banner: {
    alignItems: 'center',
    borderRadius: radius.lg,
    flexDirection: 'row',
    gap: spacing.sm + spacing.xs,
    padding: spacing.sm + spacing.xs,
  },
  icon: {
    alignItems: 'center',
    borderRadius: radius.pill,
    height: 40,
    justifyContent: 'center',
    width: 40,
  },
  text: {
    flex: 1,
    gap: 2,
  },
});

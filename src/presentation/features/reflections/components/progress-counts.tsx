import { StyleSheet, View } from 'react-native';

import type { Progress } from '@/domain/cards/progress';
import { ThemedText } from '@/presentation/components/themed-text';
import { useTheme } from '@/presentation/hooks/use-theme';
import { radius, spacing } from '@/presentation/theme/tokens';

const LABELS: { key: keyof Progress; one: string; many: string }[] = [
  { key: 'saved', one: 'card saved', many: 'cards saved' },
  { key: 'revisited', one: 'revisited', many: 'revisited' },
  { key: 'conversations', one: 'conversation had', many: 'conversations had' },
  { key: 'boundaries', one: 'boundary set', many: 'boundaries set' },
  { key: 'resolved', one: 'resolved', many: 'resolved' },
];

/**
 * What the person has done, as plain counts. Never a score, a streak or a grade, and nothing
 * that goes down when they take a break.
 */
export function ProgressCounts({ progress }: { progress: Progress }) {
  const { colors } = useTheme();
  const shown = LABELS.filter(({ key }) => key === 'saved' || progress[key] > 0);
  return (
    <View style={styles.row}>
      {shown.map(({ key, one, many }) => {
        const label = progress[key] === 1 ? one : many;
        return (
          <View
            key={key}
            accessible
            accessibilityLabel={`${progress[key]} ${label}`}
            style={[styles.pill, { backgroundColor: colors.surface }]}>
            <ThemedText variant="label">{progress[key]}</ThemedText>
            <ThemedText variant="caption" color="textMuted">
              {label}
            </ThemedText>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  pill: {
    alignItems: 'baseline',
    borderRadius: radius.pill,
    flexDirection: 'row',
    gap: spacing.xs + 2,
    paddingHorizontal: spacing.sm + spacing.xs,
    paddingVertical: spacing.xs + 2,
  },
});

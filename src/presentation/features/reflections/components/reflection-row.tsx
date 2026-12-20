import { StyleSheet, View } from 'react-native';

import type { Reflection } from '@/domain/cards/types';
import { NEXT_STEPS } from '@/domain/clarity/taxonomy';
import { Icon } from '@/presentation/components/icon';
import { PressableScale } from '@/presentation/components/pressable-scale';
import { ThemedText } from '@/presentation/components/themed-text';
import { TOPIC_ICON, TOPIC_TINT } from '@/presentation/features/reflect/icons';
import { useTheme } from '@/presentation/hooks/use-theme';
import { friendlyDate } from '@/presentation/lib/dates';
import { elevation, radius, spacing } from '@/presentation/theme/tokens';

/** What the latest look back says, such as "Settled" or the person's own line. */
function statusOf(reflection: Reflection, due: boolean): string | null {
  if (reflection.resolved) {
    return 'Feels resolved';
  }
  if (due) {
    return 'Ready to revisit';
  }
  const last = reflection.revisits.at(-1);
  return last ? last.happened || last.seeNow || 'Revisited' : null;
}

/**
 * One saved card, in History and on Home: what it was about, in the person's own summary, the
 * step chosen, and what happened next.
 */
export function ReflectionRow({
  reflection,
  due = false,
  onPress,
  testID,
}: {
  reflection: Reflection;
  due?: boolean;
  onPress: () => void;
  testID?: string;
}) {
  const { colors } = useTheme();
  const step = reflection.nextStep ? NEXT_STEPS[reflection.nextStep.kind] : null;
  const status = statusOf(reflection, due);

  return (
    <PressableScale
      testID={testID ?? `card-row-${reflection.id}`}
      accessibilityRole="button"
      accessibilityLabel={[reflection.title, friendlyDate(reflection.savedAt), step?.label, status]
        .filter(Boolean)
        .join('. ')}
      onPress={onPress}
      style={[styles.row, { backgroundColor: colors.surface, boxShadow: elevation.raised }]}>
      <View style={[styles.badge, { backgroundColor: colors[TOPIC_TINT[reflection.topic]] }]}>
        <Icon name={TOPIC_ICON[reflection.topic]} size={20} />
      </View>
      <View style={styles.text}>
        <ThemedText variant="label" numberOfLines={1}>
          {reflection.title}
        </ThemedText>
        {reflection.summary ? (
          <ThemedText variant="caption" numberOfLines={1}>
            {reflection.summary}
          </ThemedText>
        ) : null}
        <ThemedText variant="caption" color="textMuted" numberOfLines={1}>
          {friendlyDate(reflection.savedAt)}
          {step ? ` · ${step.label}` : ''}
        </ThemedText>
        {status ? (
          <View
            style={[styles.status, { backgroundColor: due ? colors.butter : colors.surfaceMuted }]}>
            <ThemedText variant="caption" numberOfLines={2}>
              {status}
            </ThemedText>
          </View>
        ) : null}
      </View>
      <Icon name="chevron-forward" size={18} color="textMuted" />
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  row: {
    alignItems: 'center',
    borderRadius: radius.lg,
    flexDirection: 'row',
    gap: spacing.sm + spacing.xs,
    padding: spacing.md,
  },
  status: {
    alignSelf: 'flex-start',
    borderRadius: radius.md,
    marginTop: spacing.xs,
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
  },
  badge: {
    alignItems: 'center',
    borderRadius: radius.pill,
    height: 44,
    justifyContent: 'center',
    width: 44,
  },
  text: {
    flex: 1,
    gap: 2,
  },
});

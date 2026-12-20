import { StyleSheet, View } from 'react-native';

import type { Reflection } from '@/domain/cards/types';
import { NEXT_STEPS } from '@/domain/clarity/taxonomy';
import { Icon } from '@/presentation/components/icon';
import { PressableScale } from '@/presentation/components/pressable-scale';
import { ThemedText } from '@/presentation/components/themed-text';
import { TOPIC_ICON } from '@/presentation/features/reflect/icons';
import { useTheme } from '@/presentation/hooks/use-theme';
import { friendlyDate } from '@/presentation/lib/dates';
import { radius, spacing } from '@/presentation/theme/tokens';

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

/** One saved card in History: what it was about, the step chosen, and what happened next. */
export function ReflectionRow({
  reflection,
  due = false,
  onPress,
}: {
  reflection: Reflection;
  due?: boolean;
  onPress: () => void;
}) {
  const { colors } = useTheme();
  const step = reflection.nextStep ? NEXT_STEPS[reflection.nextStep.kind] : null;
  const status = statusOf(reflection, due);

  return (
    <PressableScale
      testID={`card-row-${reflection.id}`}
      accessibilityRole="button"
      accessibilityLabel={[reflection.title, friendlyDate(reflection.savedAt), step?.label, status]
        .filter(Boolean)
        .join('. ')}
      onPress={onPress}
      style={[
        styles.row,
        { backgroundColor: colors.surface, boxShadow: `0 6px 18px ${colors.shadow}` },
      ]}>
      <View style={[styles.badge, { backgroundColor: colors.primarySoft }]}>
        <Icon name={TOPIC_ICON[reflection.topic]} size={20} color="primary" />
      </View>
      <View style={styles.text}>
        <ThemedText variant="label" numberOfLines={1}>
          {reflection.title}
        </ThemedText>
        <ThemedText variant="caption" color="textMuted" numberOfLines={1}>
          {friendlyDate(reflection.savedAt)}
          {step ? ` · ${step.label}` : ''}
        </ThemedText>
        {status ? (
          <ThemedText variant="caption" color={due ? 'primary' : 'text'} numberOfLines={2}>
            {status}
          </ThemedText>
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
    padding: spacing.sm + spacing.xs,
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

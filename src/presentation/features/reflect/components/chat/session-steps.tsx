import { StyleSheet, View } from 'react-native';

import type { Stage } from '@/domain/clarity/types';
import { useTheme } from '@/presentation/hooks/use-theme';
import { radius, spacing } from '@/presentation/theme/tokens';

/** The steps a session walks through, ending at the card. A follow-up belongs to the first. */
const STEPS: Stage[] = ['share', 'feelings', 'sort', 'perspectives', 'next-step', 'card'];

/**
 * A quiet line showing how far the session is from its Clarity Card, so the end is always in
 * sight. It shows where the person is, never how well they're doing.
 */
export function SessionSteps({ stage }: { stage: Stage }) {
  const { colors } = useTheme();
  // A talked-through session has no steps to count, only a conversation. The bar stays for one
  // saved from the earlier, step-by-step guide.
  if (!['follow-up', 'feelings', 'sort', 'perspectives', 'next-step'].includes(stage)) {
    return null;
  }
  const at =
    stage === 'done' ? STEPS.length : STEPS.indexOf(stage === 'follow-up' ? 'share' : stage) + 1;
  return (
    <View
      testID="session-steps"
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={`Step ${Math.min(at, STEPS.length)} of ${STEPS.length}`}
      accessibilityValue={{ min: 0, max: STEPS.length, now: at }}
      style={styles.row}>
      {STEPS.map((step, index) => (
        <View
          key={step}
          style={[styles.step, { backgroundColor: index < at ? colors.primary : colors.border }]}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    alignSelf: 'center',
    flexDirection: 'row',
    gap: spacing.xs,
    paddingBottom: spacing.sm,
    paddingTop: spacing.xs,
    width: 132,
  },
  step: {
    borderRadius: radius.pill,
    flex: 1,
    height: 3,
  },
});

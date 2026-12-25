import { StyleSheet, View } from 'react-native';

import { Button } from '@/presentation/components/button';
import { ThemedText } from '@/presentation/components/themed-text';
import { spacing } from '@/presentation/theme/tokens';

export const SAVE_PROBLEM = 'We couldn’t save your progress. Check your connection and try again.';

/** Said when deleting couldn't reach the account, so nothing was deleted, here or there. */
export const DELETE_PROBLEM =
  'We couldn’t reach your account, so nothing was deleted. Check your connection and try again.';

/**
 * Said when the account couldn't confirm a step, in place of the step's own button. The person's
 * choices stay as they were, and Retry sends the same save again.
 */
export function SaveProblem({ onRetry, saving }: { onRetry: () => void; saving: boolean }) {
  return (
    <View style={styles.wrap}>
      <View accessibilityRole="alert">
        <ThemedText testID="save-problem" variant="callout" color="textMuted" style={styles.text}>
          {SAVE_PROBLEM}
        </ThemedText>
      </View>
      <Button
        testID="save-retry"
        label={saving ? 'Saving…' : 'Retry'}
        disabled={saving}
        onPress={onRetry}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    gap: spacing.sm,
  },
  text: {
    textAlign: 'center',
  },
});

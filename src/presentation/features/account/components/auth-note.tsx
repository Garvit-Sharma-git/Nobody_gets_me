import { StyleSheet, View } from 'react-native';

import { Icon } from '@/presentation/components/icon';
import { ThemedText } from '@/presentation/components/themed-text';
import { useTheme } from '@/presentation/hooks/use-theme';
import { radius, spacing } from '@/presentation/theme/tokens';

/**
 * A calm note under a form: something to fix, or that something worked. It's read out as soon
 * as it appears.
 */
export function AuthNote({ text, kind = 'problem' }: { text: string; kind?: 'problem' | 'done' }) {
  const { colors } = useTheme();
  return (
    <View
      testID={kind === 'problem' ? 'auth-problem' : 'auth-done'}
      accessibilityLiveRegion="polite"
      accessibilityRole="alert"
      style={[
        styles.note,
        { backgroundColor: kind === 'problem' ? colors.roseSoft : colors.primarySoft },
      ]}>
      <Icon
        name={kind === 'problem' ? 'information-circle-outline' : 'checkmark-circle-outline'}
        size={18}
        color="primary"
      />
      <ThemedText variant="caption" style={styles.text}>
        {text}
      </ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  note: {
    alignItems: 'flex-start',
    borderRadius: radius.md,
    flexDirection: 'row',
    gap: spacing.sm,
    padding: spacing.sm + spacing.xs,
  },
  text: {
    flex: 1,
  },
});

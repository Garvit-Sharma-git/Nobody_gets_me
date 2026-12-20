import { StyleSheet, View } from 'react-native';

import { reflectionEngine } from '@/composition/backend';
import { ThemedText } from '@/presentation/components/themed-text';
import { useTheme } from '@/presentation/hooks/use-theme';
import { radius, spacing } from '@/presentation/theme/tokens';

/** Makes it obvious when responses come from the demo engine rather than the real AI. */
export function DemoBadge() {
  const { colors } = useTheme();
  if (reflectionEngine.kind !== 'demo') {
    return null;
  }
  return (
    <View style={[styles.badge, { backgroundColor: colors.butter }]}>
      <ThemedText variant="caption">Demo AI · the real AI isn’t connected yet</ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    alignSelf: 'flex-start',
    borderRadius: radius.pill,
    paddingHorizontal: spacing.sm + spacing.xs,
    paddingVertical: 2,
  },
});

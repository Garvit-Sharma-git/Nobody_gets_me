import { StyleSheet, View } from 'react-native';

import { Icon } from '@/components/icon';
import { PressableScale } from '@/components/pressable-scale';
import { ThemedText } from '@/components/themed-text';
import { VIA_ICON } from '@/features/safety/helpline-list';
import { contactHelpline, helplineLabel, type Helpline } from '@/features/safety/helplines';
import { useTheme } from '@/hooks/use-theme';
import { minTouchTarget, radius, spacing } from '@/theme/tokens';

/** Compact helpline buttons for places with little room. Free, never behind a paywall. */
export function HelplinePills({ helplines }: { helplines: Helpline[] }) {
  const { colors } = useTheme();
  return (
    <View style={styles.row}>
      {helplines.map((helpline) => (
        <PressableScale
          key={helpline.id}
          accessibilityRole={helpline.via === 'web' ? 'link' : 'button'}
          accessibilityLabel={helplineLabel(helpline)}
          accessibilityHint={helpline.description}
          onPress={() => contactHelpline(helpline)}
          style={[styles.pill, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <Icon name={VIA_ICON[helpline.via]} size={16} color="primary" />
          <ThemedText variant="label" style={styles.label}>
            {helpline.pillLabel}
          </ThemedText>
        </PressableScale>
      ))}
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
    alignItems: 'center',
    borderRadius: radius.pill,
    borderWidth: StyleSheet.hairlineWidth,
    flexDirection: 'row',
    gap: spacing.xs + 2,
    maxWidth: '100%',
    minHeight: minTouchTarget,
    paddingHorizontal: spacing.sm + spacing.xs + 2,
    paddingVertical: spacing.xs,
  },
  // A long name wraps rather than pushing its number off the screen.
  label: {
    flexShrink: 1,
  },
});

import { StyleSheet, View } from 'react-native';

import { PressableScale } from '@/presentation/components/pressable-scale';
import { ThemedText } from '@/presentation/components/themed-text';
import { useTheme } from '@/presentation/hooks/use-theme';
import { haptic } from '@/presentation/lib/haptics';
import { minTouchTarget, radius, spacing } from '@/presentation/theme/tokens';

/** Two or three views of one screen, such as Chats and Calls in History. */
export function SegmentedTabs<Id extends string>({
  options,
  value,
  onChange,
  label,
}: {
  options: { id: Id; label: string; testID: string }[];
  value: Id;
  onChange: (id: Id) => void;
  /** Spoken name for the group. */
  label: string;
}) {
  const { colors } = useTheme();
  return (
    <View
      accessibilityRole="tablist"
      accessibilityLabel={label}
      style={[styles.track, { backgroundColor: colors.surfaceMuted }]}>
      {options.map((option) => {
        const selected = option.id === value;
        return (
          <PressableScale
            key={option.id}
            testID={option.testID}
            accessibilityRole="tab"
            accessibilityLabel={option.label}
            accessibilityState={{ selected }}
            pressedScale={0.97}
            onPress={() => {
              if (!selected) {
                haptic('selection');
                onChange(option.id);
              }
            }}
            style={[
              styles.segment,
              selected && {
                backgroundColor: colors.surface,
                boxShadow: `0 2px 8px ${colors.shadow}`,
              },
            ]}>
            <ThemedText variant="label" color={selected ? 'text' : 'textMuted'}>
              {option.label}
            </ThemedText>
          </PressableScale>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  track: {
    borderRadius: radius.pill,
    flexDirection: 'row',
    gap: spacing.xs,
    padding: spacing.xs,
  },
  segment: {
    alignItems: 'center',
    borderRadius: radius.pill,
    flex: 1,
    justifyContent: 'center',
    minHeight: minTouchTarget - spacing.sm,
  },
});

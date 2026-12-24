import { StyleSheet, useWindowDimensions, View } from 'react-native';

import { Icon, type IconName } from '@/presentation/components/icon';
import { PressableScale } from '@/presentation/components/pressable-scale';
import { ThemedText } from '@/presentation/components/themed-text';
import { useTheme } from '@/presentation/hooks/use-theme';
import { haptic } from '@/presentation/lib/haptics';
import type { ColorName } from '@/presentation/theme/colors';
import { largeText, radius, spacing } from '@/presentation/theme/tokens';

/**
 * A big, full-width answer, with an optional line under it. A check and a border mark the choice,
 * never colour alone. A disabled row stays readable, a little faded, and still says why on a tap.
 */
export function OptionRow({
  label,
  line,
  icon,
  tint,
  selected,
  disabled = false,
  onSelect,
  role,
  testID,
}: {
  label: string;
  line?: string;
  icon: IconName;
  tint: ColorName;
  selected: boolean;
  disabled?: boolean;
  onSelect: () => void;
  role: 'radio' | 'checkbox';
  testID?: string;
}) {
  const { colors } = useTheme();
  const { fontScale } = useWindowDimensions();
  return (
    <PressableScale
      testID={testID}
      accessibilityRole={role}
      accessibilityState={{ checked: selected, disabled }}
      accessibilityLabel={line ? `${label} ${line}` : label}
      onPress={() => {
        if (!selected && !disabled) {
          haptic('selection');
        }
        onSelect();
      }}
      style={[
        styles.row,
        disabled && styles.resting,
        {
          backgroundColor: selected ? colors.primarySoft : colors.surface,
          borderColor: selected ? colors.primary : colors.surface,
        },
      ]}>
      {fontScale > largeText ? null : (
        <View style={[styles.icon, { backgroundColor: colors[tint] }]}>
          <Icon name={icon} size={22} />
        </View>
      )}
      <View style={styles.words}>
        <ThemedText variant="bodyStrong">{label}</ThemedText>
        {line ? (
          <ThemedText variant="caption" color="textMuted">
            {line}
          </ThemedText>
        ) : null}
      </View>
      <Icon
        name={selected ? 'checkmark-circle' : 'ellipse-outline'}
        size={24}
        color={selected ? 'primary' : 'textMuted'}
      />
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  row: {
    alignItems: 'center',
    borderRadius: spacing.lg,
    borderWidth: 2,
    flexDirection: 'row',
    gap: spacing.md,
    minHeight: 72,
    paddingHorizontal: spacing.md - 2,
    paddingVertical: spacing.sm + spacing.xs,
  },
  // Faded, but its text still meets AA contrast: the rows rest, they don't disappear.
  resting: {
    opacity: 0.7,
  },
  icon: {
    alignItems: 'center',
    borderRadius: radius.pill,
    height: 44,
    justifyContent: 'center',
    width: 44,
  },
  words: {
    flex: 1,
    gap: 2,
  },
});

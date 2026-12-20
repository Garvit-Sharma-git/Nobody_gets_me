import { StyleSheet, useWindowDimensions, View } from 'react-native';

import { Icon, type IconName } from '@/presentation/components/icon';
import { PressableScale } from '@/presentation/components/pressable-scale';
import { ThemedText } from '@/presentation/components/themed-text';
import { useTheme } from '@/presentation/hooks/use-theme';
import { haptic } from '@/presentation/lib/haptics';
import type { ColorName } from '@/presentation/theme/colors';
import { largeText, radius, spacing } from '@/presentation/theme/tokens';

/** A big, full-width answer. A check and a border mark the choice, never colour alone. */
export function OptionRow({
  label,
  icon,
  tint,
  selected,
  onSelect,
  role,
  testID,
}: {
  label: string;
  icon: IconName;
  tint: ColorName;
  selected: boolean;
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
      accessibilityState={{ checked: selected }}
      accessibilityLabel={label}
      onPress={() => {
        if (!selected) {
          haptic('selection');
        }
        onSelect();
      }}
      style={[
        styles.row,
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
      <ThemedText variant="bodyStrong" style={styles.label}>
        {label}
      </ThemedText>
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
  icon: {
    alignItems: 'center',
    borderRadius: radius.pill,
    height: 44,
    justifyContent: 'center',
    width: 44,
  },
  label: {
    flex: 1,
  },
});

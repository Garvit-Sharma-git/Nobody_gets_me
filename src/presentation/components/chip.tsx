import { StyleSheet } from 'react-native';

import { Icon } from '@/presentation/components/icon';
import { PressableScale } from '@/presentation/components/pressable-scale';
import { ThemedText } from '@/presentation/components/themed-text';
import { useTheme } from '@/presentation/hooks/use-theme';
import { haptic } from '@/presentation/lib/haptics';
import { minTouchTarget, radius, spacing } from '@/presentation/theme/tokens';

/**
 * A compact option. Chosen chips turn soft teal with a check, so the state never relies on
 * colour alone.
 */
export function Chip({
  label,
  selected,
  onSelect,
  accessibilityLabel,
  role = 'radio',
  testID,
}: {
  label: string;
  selected: boolean;
  onSelect: () => void;
  accessibilityLabel?: string;
  /** "checkbox" when several chips in a group can be picked at once. */
  role?: 'radio' | 'checkbox';
  testID?: string;
}) {
  const { colors } = useTheme();
  return (
    <PressableScale
      testID={testID}
      accessibilityRole={role}
      accessibilityState={{ checked: selected }}
      accessibilityLabel={accessibilityLabel ?? label}
      pressedScale={0.94}
      onPress={() => {
        if (!selected) {
          haptic('selection');
        }
        onSelect();
      }}
      style={[
        styles.chip,
        {
          backgroundColor: selected ? colors.primarySoft : colors.surface,
          borderColor: selected ? colors.primary : colors.border,
        },
      ]}>
      {selected ? <Icon name="checkmark" size={16} color="primary" /> : null}
      <ThemedText variant="label" color={selected ? 'primary' : 'text'}>
        {label}
      </ThemedText>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  chip: {
    alignItems: 'center',
    borderRadius: radius.pill,
    borderWidth: 1,
    flexDirection: 'row',
    gap: spacing.xs,
    justifyContent: 'center',
    minHeight: minTouchTarget - 4,
    paddingHorizontal: spacing.md,
  },
});

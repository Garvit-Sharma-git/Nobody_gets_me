import { StyleSheet, View } from 'react-native';

import { PAUSE_ANIMALS, type PauseAnimal } from '@/domain/wellbeing/pause-animals';
import { PressableScale } from '@/presentation/components/pressable-scale';
import { BreathingAnimal } from '@/presentation/features/pause/components/breathing-animal';
import { useTheme } from '@/presentation/hooks/use-theme';
import { haptic } from '@/presentation/lib/haptics';
import { minTouchTarget, radius, spacing } from '@/presentation/theme/tokens';

/** A row of animals to breathe along with. The choice is kept for next time. */
export function AnimalPicker({
  value,
  onChange,
}: {
  value: PauseAnimal;
  onChange: (animal: PauseAnimal) => void;
}) {
  const { colors } = useTheme();
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel="Choose an animal" style={styles.row}>
      {PAUSE_ANIMALS.map(({ id, label }) => {
        const selected = id === value;
        return (
          <PressableScale
            key={id}
            testID={`pause-animal-${id}`}
            accessibilityRole="radio"
            accessibilityLabel={label}
            accessibilityState={{ checked: selected }}
            pressedScale={0.9}
            onPress={() => {
              if (!selected) {
                haptic('selection');
                onChange(id);
              }
            }}
            style={[
              styles.choice,
              {
                backgroundColor: selected ? colors.primarySoft : colors.surface,
                borderColor: selected ? colors.primary : colors.border,
              },
            ]}>
            <BreathingAnimal animal={id} size={34} awake />
          </PressableScale>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  // Six fit on one line on a 360-point-wide phone.
  row: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
    justifyContent: 'center',
  },
  choice: {
    alignItems: 'center',
    borderRadius: radius.pill,
    borderWidth: 2,
    height: minTouchTarget,
    justifyContent: 'center',
    width: minTouchTarget,
  },
});

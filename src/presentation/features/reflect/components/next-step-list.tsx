import { StyleSheet, View } from 'react-native';

import { NEXT_STEPS } from '@/domain/clarity/taxonomy';
import type { NextStepKind } from '@/domain/clarity/types';
import { Icon } from '@/presentation/components/icon';
import { PressableScale } from '@/presentation/components/pressable-scale';
import { ThemedText } from '@/presentation/components/themed-text';
import { NEXT_STEP_ICON } from '@/presentation/features/reflect/icons';
import { useTheme } from '@/presentation/hooks/use-theme';
import { haptic } from '@/presentation/lib/haptics';
import { radius, spacing } from '@/presentation/theme/tokens';

export const STEP_ORDER: NextStepKind[] = [
  'ask',
  'wait',
  'express',
  'boundary',
  'let-go',
  'reflect',
];

/**
 * The six next steps, each with a neutral line about what it means. Nothing is chosen in
 * advance: the app never picks for the person.
 */
export function NextStepList({
  value,
  onChange,
}: {
  value: NextStepKind | null;
  onChange: (kind: NextStepKind) => void;
}) {
  const { colors } = useTheme();
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel="Next step" style={styles.list}>
      {STEP_ORDER.map((kind) => {
        const step = NEXT_STEPS[kind];
        const selected = value === kind;
        return (
          <PressableScale
            key={kind}
            testID={`next-step-${kind}`}
            accessibilityRole="radio"
            accessibilityLabel={`${step.label}. ${step.explain}`}
            accessibilityState={{ checked: selected }}
            pressedScale={0.98}
            onPress={() => {
              if (!selected) {
                haptic('selection');
                onChange(kind);
              }
            }}
            style={[
              styles.option,
              {
                backgroundColor: selected ? colors.primarySoft : colors.surface,
                borderColor: selected ? colors.primary : colors.border,
              },
            ]}>
            <View
              style={[
                styles.icon,
                { backgroundColor: selected ? colors.surface : colors.surfaceMuted },
              ]}>
              <Icon name={NEXT_STEP_ICON[kind]} size={20} color="primary" />
            </View>
            <View style={styles.text}>
              <ThemedText variant="label" color={selected ? 'primary' : 'text'}>
                {step.label}
              </ThemedText>
              <ThemedText variant="caption" color="textMuted">
                {step.explain}
              </ThemedText>
            </View>
            <View
              style={[
                styles.radio,
                { borderColor: selected ? colors.primary : colors.border },
                selected && { backgroundColor: colors.primary },
              ]}>
              {selected ? <Icon name="checkmark" size={14} color="onPrimary" /> : null}
            </View>
          </PressableScale>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  list: {
    gap: spacing.sm,
  },
  option: {
    alignItems: 'center',
    borderRadius: radius.lg,
    borderWidth: 1.5,
    flexDirection: 'row',
    gap: spacing.sm + spacing.xs,
    minHeight: 64,
    paddingHorizontal: spacing.sm + spacing.xs,
    paddingVertical: spacing.sm,
  },
  icon: {
    alignItems: 'center',
    borderRadius: radius.pill,
    height: 40,
    justifyContent: 'center',
    width: 40,
  },
  text: {
    flex: 1,
    gap: 2,
  },
  radio: {
    alignItems: 'center',
    borderRadius: radius.pill,
    borderWidth: 1.5,
    height: 22,
    justifyContent: 'center',
    width: 22,
  },
});

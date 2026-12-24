import { StyleSheet, View } from 'react-native';

import { SUPPORT_MODES, type SupportMode } from '@/domain/onboarding/types';
import { FadeIn } from '@/presentation/components/fade-in';
import { OptionRow } from '@/presentation/features/onboarding/components/option-row';
import { SUPPORT_OPTIONS } from '@/presentation/features/onboarding/content';
import { spacing } from '@/presentation/theme/tokens';

/**
 * What helps most when something's bothering them: one, or none. A second tap on the chosen one
 * clears it. Shared by onboarding and Settings.
 */
export function SupportOptions({
  mode,
  onChange,
}: {
  mode: SupportMode | null;
  onChange: (mode: SupportMode | null) => void;
}) {
  return (
    <View
      accessibilityRole="radiogroup"
      accessibilityLabel="What helps most"
      style={styles.options}>
      {SUPPORT_MODES.map((id, index) => (
        <FadeIn key={id} order={index + 1}>
          <OptionRow
            testID={`support-${id}`}
            role="radio"
            label={SUPPORT_OPTIONS[id].label}
            line={SUPPORT_OPTIONS[id].line}
            icon={SUPPORT_OPTIONS[id].icon}
            tint={SUPPORT_OPTIONS[id].tint}
            selected={mode === id}
            onSelect={() => onChange(mode === id ? null : id)}
          />
        </FadeIn>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  options: {
    gap: spacing.sm + spacing.xs,
  },
});

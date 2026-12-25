import { StyleSheet, View } from 'react-native';

import { type Interest, INTERESTS } from '@/domain/clarity/taxonomy';
import { MAX_INTERESTS } from '@/domain/onboarding/steps';
import { FadeIn } from '@/presentation/components/fade-in';
import { OptionRow } from '@/presentation/features/onboarding/components/option-row';
import { INTEREST_LOOK } from '@/presentation/features/onboarding/content';
import { announce } from '@/presentation/lib/announce';
import { spacing } from '@/presentation/theme/tokens';

const ORDER = Object.keys(INTERESTS) as Interest[];

/**
 * The six kinds of situation, to pick up to three. Once three are picked, the rest rest until one
 * is taken off, and a screen reader hears why. Shared by onboarding and Settings.
 */
export function InterestOptions({
  picked,
  onChange,
}: {
  picked: Interest[];
  onChange: (picked: Interest[]) => void;
}) {
  const full = picked.length >= MAX_INTERESTS;
  return (
    <View accessibilityLabel="What tends to get stuck in your head" style={styles.options}>
      {ORDER.map((id, index) => {
        const selected = picked.includes(id);
        return (
          <FadeIn key={id} order={index + 1}>
            <OptionRow
              testID={`interest-${id}`}
              role="checkbox"
              label={INTERESTS[id].label}
              icon={INTEREST_LOOK[id].icon}
              tint={INTEREST_LOOK[id].tint}
              selected={selected}
              disabled={full && !selected}
              onSelect={() => {
                if (selected) {
                  onChange(picked.filter((item) => item !== id));
                } else if (full) {
                  announce(`You can pick up to ${MAX_INTERESTS}. Take one off to pick this.`);
                } else {
                  onChange([...picked, id]);
                }
              }}
            />
          </FadeIn>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  options: {
    gap: spacing.sm + spacing.xs,
  },
});

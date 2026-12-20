import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button } from '@/presentation/components/button';
import { Chip } from '@/presentation/components/chip';
import { spacing } from '@/presentation/theme/tokens';

/**
 * Words to pick from, with the suggested ones first and already chosen. Everything else waits
 * behind "More", so the screen starts short. Picking one past the limit replaces the oldest.
 */
export function PickList<Id extends string>({
  options,
  suggested,
  value,
  onChange,
  max,
  label,
  moreLabel,
  testID,
}: {
  options: Record<Id, { label: string }>;
  /** What the AI suggested. They stay in place even when unticked, so nothing jumps. */
  suggested: Id[];
  value: Id[];
  onChange: (ids: Id[]) => void;
  max: number;
  /** Spoken name for the group, such as "Feelings". */
  label: string;
  moreLabel: string;
  testID: string;
}) {
  const [expanded, setExpanded] = useState(suggested.length === 0);
  const all = Object.keys(options) as Id[];
  const first = [...new Set([...suggested, ...value])];
  const shown = expanded ? [...new Set([...first, ...all])] : first;

  return (
    <View accessibilityLabel={`${label}, choose up to ${max}`} style={styles.grid}>
      {shown.map((id) => {
        const selected = value.includes(id);
        return (
          <Chip
            key={id}
            testID={`${testID}-${id}`}
            role="checkbox"
            label={options[id].label}
            selected={selected}
            onSelect={() =>
              onChange(selected ? value.filter((item) => item !== id) : [...value, id].slice(-max))
            }
          />
        );
      })}
      {expanded ? null : (
        <Button
          testID={`${testID}-more`}
          variant="quiet"
          icon="chevron-down"
          label={moreLabel}
          onPress={() => setExpanded(true)}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: {
    alignItems: 'center',
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
});

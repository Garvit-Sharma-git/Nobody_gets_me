import { StyleSheet, View } from 'react-native';

import {
  EVENING_TIMES,
  type EveningTime,
  eveningLabel,
  sameEveningTime,
} from '@/domain/reminders/evening';
import { Chip } from '@/presentation/components/chip';
import { spacing } from '@/presentation/theme/tokens';

/** When the evening call rings: every half hour from 6 pm to 9:30 pm. */
export function EveningTimes({
  value,
  onChange,
}: {
  value: EveningTime;
  onChange: (at: EveningTime) => void;
}) {
  return (
    <View
      accessibilityRole="radiogroup"
      accessibilityLabel="Evening call time"
      style={styles.times}>
      {EVENING_TIMES.map((at) => {
        const label = eveningLabel(at);
        return (
          <Chip
            key={label}
            testID={`evening-${at.hour}-${at.minute}`}
            label={label}
            selected={sameEveningTime(at, value)}
            onSelect={() => onChange(at)}
          />
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  times: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
});

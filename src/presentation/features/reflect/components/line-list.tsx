import { StyleSheet, View } from 'react-native';

import { TRAPS } from '@/domain/clarity/taxonomy';
import type { Line } from '@/domain/clarity/types';
import { Button } from '@/presentation/components/button';
import { Icon } from '@/presentation/components/icon';
import { PressableScale } from '@/presentation/components/pressable-scale';
import { ThemedText } from '@/presentation/components/themed-text';
import { useTheme } from '@/presentation/hooks/use-theme';
import { radius, spacing } from '@/presentation/theme/tokens';

/**
 * One list of lines, such as "What you know". Every line can be tapped to reword it, move it
 * to the other list, or remove it, because the person is the one who knows.
 */
export function LineList({
  title,
  hint,
  lines,
  empty,
  addLabel,
  onEdit,
  onAdd,
  testID,
}: {
  title: string;
  hint?: string;
  lines: Line[];
  empty: string;
  addLabel: string;
  onEdit: (line: Line) => void;
  onAdd: () => void;
  testID: string;
}) {
  const { colors } = useTheme();
  return (
    <View testID={testID} style={styles.section}>
      <View style={styles.header}>
        <ThemedText variant="heading" accessibilityRole="header">
          {title}
        </ThemedText>
        {hint ? (
          <ThemedText variant="caption" color="textMuted">
            {hint}
          </ThemedText>
        ) : null}
      </View>
      {lines.length === 0 ? (
        <ThemedText variant="callout" color="textMuted">
          {empty}
        </ThemedText>
      ) : null}
      {lines.map((line) => {
        const trap = line.trap ? TRAPS[line.trap.id] : null;
        return (
          <PressableScale
            key={line.id}
            testID={`line-${line.id}`}
            accessibilityRole="button"
            accessibilityLabel={trap ? `${line.text}. ${trap.label}` : line.text}
            accessibilityHint="Reword it, move it to the other list, or remove it"
            onPress={() => onEdit(line)}
            style={[styles.row, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <View style={styles.text}>
              <ThemedText variant="callout">{line.text}</ThemedText>
              {trap ? (
                <ThemedText variant="caption" color="textMuted">
                  {trap.label} · {trap.meaning}
                </ThemedText>
              ) : null}
            </View>
            <Icon name="create-outline" size={18} color="textMuted" />
          </PressableScale>
        );
      })}
      <View style={styles.add}>
        <Button
          testID={`${testID}-add`}
          variant="quiet"
          icon="add"
          label={addLabel}
          onPress={onAdd}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  section: {
    gap: spacing.sm,
  },
  header: {
    gap: 2,
  },
  row: {
    alignItems: 'center',
    borderRadius: radius.md,
    borderWidth: StyleSheet.hairlineWidth,
    flexDirection: 'row',
    gap: spacing.sm,
    minHeight: 52,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm + spacing.xs,
  },
  text: {
    flex: 1,
    gap: 2,
  },
  add: {
    alignItems: 'flex-start',
    marginLeft: -spacing.md,
  },
});

import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { useReflectionsStore } from '@/composition/stores';
import { savedCards } from '@/composition/use-cases';
import { REVISIT_OPTIONS } from '@/domain/clarity/taxonomy';
import type { RevisitWhen } from '@/domain/clarity/types';
import { Button } from '@/presentation/components/button';
import { Icon } from '@/presentation/components/icon';
import { PressableScale } from '@/presentation/components/pressable-scale';
import { ThemedText } from '@/presentation/components/themed-text';
import { useTheme } from '@/presentation/hooks/use-theme';
import { friendlyDay } from '@/presentation/lib/dates';
import { haptic } from '@/presentation/lib/haptics';
import { radius, spacing } from '@/presentation/theme/tokens';

const WHEN_ORDER = Object.keys(REVISIT_OPTIONS) as RevisitWhen[];

/**
 * An optional reminder to come back to a saved card. Nothing is scheduled unless the person
 * picks a day. If notifications are off, the reminder still waits for them on Home.
 */
export function ReminderPicker({ reflectionId }: { reflectionId: string }) {
  const { colors } = useTheme();
  const reminder = useReflectionsStore(
    (state) => state.reflections.find((r) => r.id === reflectionId)?.reminder ?? null,
  );
  const [quiet, setQuiet] = useState(false);
  const [busy, setBusy] = useState(false);

  const choose = async (when: RevisitWhen) => {
    setBusy(true);
    setQuiet(!(await savedCards.remind(reflectionId, when)));
    setBusy(false);
    haptic('success');
  };

  const cancel = async () => {
    await savedCards.cancelReminder(reflectionId);
    setQuiet(false);
  };

  if (reminder) {
    return (
      <View
        testID="reminder-set"
        style={[styles.box, { backgroundColor: colors.surface, borderColor: colors.border }]}>
        <View style={styles.row}>
          <Icon name="notifications-outline" size={20} color="primary" />
          <ThemedText variant="label" style={styles.flex}>
            We’ll remind you {friendlyDay(reminder.at)}
          </ThemedText>
        </View>
        {quiet ? (
          <ThemedText variant="caption" color="textMuted">
            Notifications are off, so it’ll wait for you on Home.
          </ThemedText>
        ) : null}
        <View style={styles.actions}>
          <Button
            testID="reminder-cancel"
            variant="quiet"
            label="Cancel reminder"
            onPress={() => void cancel()}
          />
        </View>
      </View>
    );
  }

  return (
    <View style={[styles.box, { backgroundColor: colors.surface, borderColor: colors.border }]}>
      <ThemedText variant="label">Want a reminder to revisit it?</ThemedText>
      <View style={styles.options}>
        {WHEN_ORDER.map((when) => (
          <PressableScale
            key={when}
            testID={`remind-${when}`}
            accessibilityRole="button"
            accessibilityLabel={`Remind me ${REVISIT_OPTIONS[when].label.toLowerCase()}`}
            accessibilityState={{ disabled: busy }}
            disabled={busy}
            pressedScale={0.95}
            onPress={() => void choose(when)}
            style={[
              styles.option,
              { backgroundColor: colors.background, borderColor: colors.border },
            ]}>
            <ThemedText variant="label" numberOfLines={1}>
              {REVISIT_OPTIONS[when].label}
            </ThemedText>
          </PressableScale>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    gap: spacing.sm,
    padding: spacing.md,
  },
  row: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: spacing.sm,
  },
  options: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  option: {
    alignItems: 'center',
    borderRadius: radius.md,
    borderWidth: 1,
    flex: 1,
    justifyContent: 'center',
    minHeight: 48,
    paddingHorizontal: spacing.xs,
  },
  actions: {
    alignItems: 'flex-start',
    marginLeft: -spacing.md,
  },
  flex: {
    flex: 1,
  },
});

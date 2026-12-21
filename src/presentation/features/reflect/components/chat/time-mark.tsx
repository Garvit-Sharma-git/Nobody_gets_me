import { StyleSheet } from 'react-native';

import { ThemedText } from '@/presentation/components/themed-text';
import { spacing } from '@/presentation/theme/tokens';

const DAY_MS = 24 * 60 * 60 * 1000;

/** "Today 5:16 PM", "Yesterday 9:02 AM", or "Fri, Dec 18" further back. */
export function timeMarkText(at: number, now: number = Date.now()): string {
  const said = new Date(at);
  const today = new Date(now);
  today.setHours(0, 0, 0, 0);
  const time = said.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
  if (at >= today.getTime()) {
    return `Today ${time}`;
  }
  if (at >= today.getTime() - DAY_MS) {
    return `Yesterday ${time}`;
  }
  return said.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
}

/** A quiet time between messages, where the chat begins and after a long gap. */
export function TimeMark({ at }: { at: number }) {
  return (
    <ThemedText variant="caption" color="textMuted" style={styles.mark}>
      {timeMarkText(at)}
    </ThemedText>
  );
}

const styles = StyleSheet.create({
  mark: {
    alignSelf: 'center',
    paddingVertical: spacing.xs,
  },
});

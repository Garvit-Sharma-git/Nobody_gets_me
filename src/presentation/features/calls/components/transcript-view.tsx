import { StyleSheet, View } from 'react-native';

import type { TranscriptLine } from '@/domain/calls/types';
import { ThemedText } from '@/presentation/components/themed-text';
import { useTheme } from '@/presentation/hooks/use-theme';
import { radius, spacing } from '@/presentation/theme/tokens';

const time = (iso: string) =>
  new Date(iso).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });

/** A call's transcript: the guide on the left, the person on the right, in the order said. */
export function TranscriptView({ lines }: { lines: TranscriptLine[] }) {
  const { colors } = useTheme();
  if (lines.length === 0) {
    return (
      <ThemedText variant="callout" color="textMuted">
        Nothing was said on this call.
      </ThemedText>
    );
  }
  return (
    <View testID="transcript" style={styles.list}>
      {lines.map((line) => {
        const you = line.speaker === 'you';
        return (
          <View
            key={line.id}
            accessible
            accessibilityLabel={`${you ? 'You' : 'Guide'}, ${time(line.at)}: ${line.text}`}
            style={[styles.line, you ? styles.you : styles.guide]}>
            <ThemedText variant="overline" color="textMuted">
              {you ? 'YOU' : 'GUIDE'} · {time(line.at)}
            </ThemedText>
            <View
              style={[
                styles.bubble,
                you
                  ? { backgroundColor: colors.primarySoft }
                  : { backgroundColor: colors.surface, borderColor: colors.border },
                !you && styles.bordered,
              ]}>
              <ThemedText variant="callout">{line.text}</ThemedText>
            </View>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  list: {
    gap: spacing.md,
  },
  line: {
    gap: spacing.xs,
    maxWidth: '88%',
  },
  you: {
    alignItems: 'flex-end',
    alignSelf: 'flex-end',
  },
  guide: {
    alignItems: 'flex-start',
    alignSelf: 'flex-start',
  },
  bubble: {
    borderRadius: radius.lg,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm + spacing.xs,
  },
  bordered: {
    borderWidth: StyleSheet.hairlineWidth,
  },
});

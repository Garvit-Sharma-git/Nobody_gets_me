import { StyleSheet, View } from 'react-native';

import type { ChatMessage } from '@/domain/clarity/types';
import { FadeIn } from '@/presentation/components/fade-in';
import { ThemedText } from '@/presentation/components/themed-text';
import { useTheme } from '@/presentation/hooks/use-theme';
import { radius, spacing } from '@/presentation/theme/tokens';

/**
 * One message. The guide speaks from the left, in a white bubble with a thin border and no
 * avatar, so it reads as a calm voice and not a character; each paragraph it says gets its own
 * bubble. What the person wrote sits in a soft grey bubble on the right, marked "Read" once the
 * guide has it.
 */
export function MessageBubble({ message, read = false }: { message: ChatMessage; read?: boolean }) {
  const { colors } = useTheme();
  const you = message.from === 'you';
  return (
    <FadeIn style={[styles.row, you ? styles.you : styles.guide]}>
      <View
        accessible
        accessibilityLabel={`${you ? 'You' : 'Guide'}: ${message.text}${message.why ? ` ${message.why}` : ''}`}
        style={[styles.message, you ? styles.you : styles.guide]}>
        {you ? (
          <View style={[styles.bubble, { backgroundColor: colors.surfaceMuted }]}>
            <ThemedText variant="body">{message.text}</ThemedText>
          </View>
        ) : (
          <View style={styles.lines}>
            {paragraphs(message.text).map((line, index) => (
              <View
                key={index}
                style={[
                  styles.guideBubble,
                  { backgroundColor: colors.surface, borderColor: colors.border },
                ]}>
                <ThemedText variant="reading">{line}</ThemedText>
              </View>
            ))}
          </View>
        )}
        {read ? (
          <ThemedText variant="caption" color="textMuted">
            Read
          </ThemedText>
        ) : null}
        {message.why ? (
          <ThemedText variant="caption" color="textMuted">
            {message.why}
          </ThemedText>
        ) : null}
      </View>
    </FadeIn>
  );
}

/** The guide's paragraphs, split where it leaves a blank line. */
function paragraphs(text: string): string[] {
  const lines = text
    .split(/\n\s*\n/)
    .map((line) => line.trim())
    .filter(Boolean);
  return lines.length > 0 ? lines : [text];
}

const styles = StyleSheet.create({
  row: {
    maxWidth: '92%',
  },
  message: {
    gap: spacing.xs,
  },
  lines: {
    alignItems: 'flex-start',
    gap: spacing.sm,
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
    alignItems: 'center',
    borderBottomRightRadius: radius.sm,
    borderRadius: radius.xl,
    minWidth: 52,
    paddingHorizontal: spacing.md + spacing.xs,
    paddingVertical: spacing.sm + spacing.xs,
  },
  guideBubble: {
    borderBottomLeftRadius: radius.sm,
    borderRadius: radius.xl,
    borderWidth: 1,
    paddingHorizontal: spacing.md + spacing.xs,
    paddingVertical: spacing.sm + spacing.xs,
  },
});

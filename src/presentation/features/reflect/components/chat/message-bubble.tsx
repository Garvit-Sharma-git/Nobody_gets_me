import { StyleSheet, View } from 'react-native';

import type { ChatMessage } from '@/domain/clarity/types';
import { FadeIn } from '@/presentation/components/fade-in';
import { ThemedText } from '@/presentation/components/themed-text';
import { useTheme } from '@/presentation/hooks/use-theme';
import { radius, spacing } from '@/presentation/theme/tokens';

/**
 * One message. The guide speaks in plain text on the page, with no bubble and no avatar, so it
 * reads as a calm voice and not a character; what the person wrote sits in a soft bubble on the
 * right, marked "Read" once the guide has it. `lead` sets the opening question large, while it's
 * the only thing on the screen.
 */
export function MessageBubble({
  message,
  lead = false,
  read = false,
}: {
  message: ChatMessage;
  lead?: boolean;
  read?: boolean;
}) {
  const { colors } = useTheme();
  const you = message.from === 'you';
  return (
    <FadeIn style={[styles.row, you ? styles.you : styles.guide]}>
      <View
        accessible
        accessibilityLabel={`${you ? 'You' : 'Guide'}: ${message.text}${message.why ? ` ${message.why}` : ''}`}
        style={[styles.message, you ? styles.you : styles.guide]}>
        {you ? (
          <View style={[styles.bubble, { backgroundColor: colors.primarySoft }]}>
            <ThemedText variant="callout">{message.text}</ThemedText>
          </View>
        ) : (
          <ThemedText variant={lead ? 'title' : 'reading'}>{message.text}</ThemedText>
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

const styles = StyleSheet.create({
  row: {
    maxWidth: '92%',
  },
  message: {
    gap: spacing.xs,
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
    borderBottomRightRadius: radius.sm,
    borderRadius: radius.lg,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm + spacing.xs,
  },
});

import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import type { ChatMessage } from '@/features/reflect/types';
import { useTheme } from '@/hooks/use-theme';
import { radius, spacing } from '@/theme/tokens';

/** One message: the guide on the left, the person on the right. The guide has no avatar. */
export function MessageBubble({ message }: { message: ChatMessage }) {
  const { colors } = useTheme();
  const you = message.from === 'you';
  return (
    <View
      accessible
      accessibilityLabel={`${you ? 'You' : 'Guide'}: ${message.text}${message.why ? ` ${message.why}` : ''}`}
      style={[styles.row, you ? styles.you : styles.guide]}>
      <View
        style={[
          styles.bubble,
          you
            ? [styles.youBubble, { backgroundColor: colors.primarySoft }]
            : [styles.guideBubble, { backgroundColor: colors.surface, borderColor: colors.border }],
        ]}>
        <ThemedText variant="callout">{message.text}</ThemedText>
      </View>
      {message.why ? (
        <ThemedText variant="caption" color="textMuted" style={styles.why}>
          {message.why}
        </ThemedText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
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
  youBubble: {
    borderBottomRightRadius: radius.sm,
  },
  guideBubble: {
    borderBottomLeftRadius: radius.sm,
    borderWidth: StyleSheet.hairlineWidth,
  },
  why: {
    paddingHorizontal: spacing.xs,
  },
});

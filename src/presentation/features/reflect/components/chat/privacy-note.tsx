import { StyleSheet, View } from 'react-native';

import { Icon } from '@/presentation/components/icon';
import { ThemedText } from '@/presentation/components/themed-text';
import { spacing } from '@/presentation/theme/tokens';

/**
 * A quiet promise at the top of the chat. It says only what's true: an unsaved chat lives in
 * memory, and a saved one is kept encrypted, on this phone and, if they turned it on, with their
 * account, end to end.
 */
export function PrivacyNote() {
  return (
    <View testID="chat-privacy" accessible style={styles.note}>
      <View style={styles.line}>
        <Icon name="lock-closed-outline" size={14} color="textMuted" />
        <ThemedText variant="caption" color="textMuted">
          Your chats are private to you.
        </ThemedText>
      </View>
      <ThemedText variant="caption" color="textMuted" style={styles.center}>
        Only the ones you save are kept, encrypted so only you can read them.
      </ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  note: {
    alignItems: 'center',
    alignSelf: 'center',
    paddingBottom: spacing.sm,
    paddingHorizontal: spacing.md,
  },
  line: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: spacing.xs,
  },
  center: {
    textAlign: 'center',
  },
});

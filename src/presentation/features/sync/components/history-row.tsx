import { useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import type { HistoryStatus } from '@/application/sync/history-sync';
import { Icon } from '@/presentation/components/icon';
import { PressableScale } from '@/presentation/components/pressable-scale';
import { ThemedText } from '@/presentation/components/themed-text';
import { useHistoryStatus } from '@/presentation/features/sync/use-history-sync';
import { useTheme } from '@/presentation/hooks/use-theme';
import { radius, spacing } from '@/presentation/theme/tokens';

const DETAIL: Partial<Record<HistoryStatus, { label: string; detail: string }>> = {
  on: { label: 'Your history on every device', detail: 'On · only you can read it' },
  off: { label: 'Your history on every device', detail: 'Off · kept only on this device' },
  'needs-key': { label: 'Bring your history here', detail: 'Enter your recovery key' },
  unreachable: { label: 'Your history on every device', detail: 'Can’t check right now' },
  checking: { label: 'Your history on every device', detail: 'Checking…' },
};

/**
 * Opens "Your history on every device". Settings always shows it; History shows it only when
 * there's something to do: a recovery key to enter, or saved chats and calls that could follow
 * the account. Nothing shows without a backend, or before anyone's signed in.
 */
export function HistoryRow({ only }: { only?: HistoryStatus[] }) {
  const router = useRouter();
  const { colors } = useTheme();
  const status = useHistoryStatus();
  const text = DETAIL[status];
  if (!text || (only && !only.includes(status))) {
    return null;
  }
  return (
    <PressableScale
      testID="open-history-sync"
      accessibilityRole="button"
      accessibilityLabel={`${text.label}. ${text.detail}`}
      onPress={() => router.push('/history-sync')}
      style={[styles.row, { backgroundColor: colors.surface }]}>
      <Icon name="sync-outline" size={20} color="primary" />
      <View style={styles.flex}>
        <ThemedText variant="label">{text.label}</ThemedText>
        <ThemedText variant="caption" color="textMuted">
          {text.detail}
        </ThemedText>
      </View>
      <Icon name="chevron-forward" size={18} color="textMuted" />
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  row: {
    alignItems: 'center',
    borderRadius: radius.lg,
    flexDirection: 'row',
    gap: spacing.md,
    minHeight: 56,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  flex: {
    flex: 1,
  },
});

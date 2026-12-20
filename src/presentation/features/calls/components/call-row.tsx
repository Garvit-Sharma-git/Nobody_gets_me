import { StyleSheet, View } from 'react-native';

import { callSeconds, callSummary, formatDuration } from '@/domain/calls/summary';
import type { Call } from '@/domain/calls/types';
import { VOICE_STYLES } from '@/domain/calls/voices';
import { Icon } from '@/presentation/components/icon';
import { PressableScale } from '@/presentation/components/pressable-scale';
import { ThemedText } from '@/presentation/components/themed-text';
import { useTheme } from '@/presentation/hooks/use-theme';
import { friendlyDate } from '@/presentation/lib/dates';
import { radius, spacing } from '@/presentation/theme/tokens';

const clock = (iso: string) =>
  new Date(iso).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });

/** One call in History: when, how long, the voice, and the first thing the person said. */
export function CallRow({ call, onPress }: { call: Call; onPress: () => void }) {
  const { colors } = useTheme();
  const summary = callSummary(call);
  const when = `${friendlyDate(call.startedAt)}, ${clock(call.startedAt)}`;
  const length = formatDuration(callSeconds(call));
  const voice = `${VOICE_STYLES[call.voice].label} voice`;

  return (
    <PressableScale
      testID={`call-row-${call.id}`}
      accessibilityRole="button"
      accessibilityLabel={[
        `Call, ${when}`,
        length,
        voice,
        summary,
        call.reflectionId ? 'Became a card' : null,
      ]
        .filter(Boolean)
        .join('. ')}
      onPress={onPress}
      style={[
        styles.row,
        { backgroundColor: colors.surface, boxShadow: `0 6px 18px ${colors.shadow}` },
      ]}>
      <View style={[styles.badge, { backgroundColor: colors.primarySoft }]}>
        <Icon name="call-outline" size={20} color="primary" />
      </View>
      <View style={styles.text}>
        <ThemedText variant="label" numberOfLines={1}>
          {when}
        </ThemedText>
        <ThemedText variant="caption" color="textMuted" numberOfLines={1}>
          {length} · {voice}
          {call.reflectionId ? ' · Became a card' : ''}
        </ThemedText>
        {summary ? (
          <ThemedText variant="caption" numberOfLines={2}>
            {summary}
          </ThemedText>
        ) : null}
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
    gap: spacing.sm + spacing.xs,
    padding: spacing.sm + spacing.xs,
  },
  badge: {
    alignItems: 'center',
    borderRadius: radius.pill,
    height: 44,
    justifyContent: 'center',
    width: 44,
  },
  text: {
    flex: 1,
    gap: 2,
  },
});

import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Platform, StyleSheet, TextInput, type TextStyle, View } from 'react-native';

import { useCallsStore, useReflectionsStore } from '@/composition/stores';
import { dueRevisits, progressOf } from '@/domain/cards/progress';
import type { Reflection } from '@/domain/cards/types';
import { AppScreen } from '@/presentation/components/app-screen';
import { Button } from '@/presentation/components/button';
import { FadeIn } from '@/presentation/components/fade-in';
import { Icon } from '@/presentation/components/icon';
import { SegmentedTabs } from '@/presentation/components/segmented-tabs';
import { ThemedText } from '@/presentation/components/themed-text';
import { CallButton } from '@/presentation/features/calls/components/call-button';
import { CallRow } from '@/presentation/features/calls/components/call-row';
import { useStartCall } from '@/presentation/features/calls/use-start-call';
import { useStartSession } from '@/presentation/features/reflect/use-start-session';
import { ProgressCounts } from '@/presentation/features/reflections/components/progress-counts';
import { ReflectionRow } from '@/presentation/features/reflections/components/reflection-row';
import { HistoryRow } from '@/presentation/features/sync/components/history-row';
import { useTheme } from '@/presentation/hooks/use-theme';
import { timeGroup } from '@/presentation/lib/dates';
import { radius, spacing, typography } from '@/presentation/theme/tokens';

/** Search shows up once there are enough cards to need it. */
const SEARCH_FROM = 4;

function matches(reflection: Reflection, query: string): boolean {
  const words = [
    reflection.title,
    reflection.summary,
    reflection.words.text,
    reflection.nextStep?.note ?? '',
    ...(reflection.conversation ?? []).map((line) => line.text),
    ...reflection.lines.map((line) => line.text),
  ]
    .join(' ')
    .toLowerCase();
  return query
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean)
    .every((word) => words.includes(word));
}

/**
 * History, in two tabs. Chats: every saved chat with its card, newest first, and plain counts of
 * what the person has done. Calls: every call, with its transcript.
 */
export default function HistoryScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const startSession = useStartSession();
  const startCall = useStartCall();
  const reflections = useReflectionsStore((state) => state.reflections);
  const calls = useCallsStore((state) => state.calls);
  const [view, setView] = useState<'chats' | 'calls'>('chats');
  const [query, setQuery] = useState('');
  const due = new Set(dueRevisits(reflections).map((reflection) => reflection.id));
  const shown = query.trim() ? reflections.filter((r) => matches(r, query)) : reflections;

  return (
    <AppScreen tab right={<CallButton />}>
      <FadeIn order={0} style={styles.top}>
        <ThemedText variant="title" accessibilityRole="header">
          History
        </ThemedText>
        <SegmentedTabs
          label="History"
          value={view}
          onChange={setView}
          options={[
            { id: 'chats', label: `Chats · ${reflections.length}`, testID: 'history-chats' },
            { id: 'calls', label: `Calls · ${calls.length}`, testID: 'history-calls' },
          ]}
        />
        {/* Only when there's something to do: a key to enter, or history that could follow them. */}
        <HistoryRow
          only={reflections.length + calls.length > 0 ? ['needs-key', 'off'] : ['needs-key']}
        />
      </FadeIn>

      {view === 'calls' ? (
        calls.length === 0 ? (
          <FadeIn order={1} style={styles.empty}>
            <View style={[styles.emptyIcon, { backgroundColor: colors.primarySoft }]}>
              <Icon name="call-outline" size={28} color="primary" />
            </View>
            <ThemedText variant="heading" style={styles.centered}>
              Your calls will show up here
            </ThemedText>
            <ThemedText color="textMuted" style={styles.centered}>
              Each one keeps a transcript of what was said.
            </ThemedText>
            <Button
              testID="history-call"
              variant="secondary"
              label="Talk it through on a call"
              onPress={startCall}
            />
          </FadeIn>
        ) : (
          <FadeIn order={1} style={styles.list}>
            {calls.map((call) => (
              <CallRow
                key={call.id}
                call={call}
                onPress={() => router.push({ pathname: '/calls/[id]', params: { id: call.id } })}
              />
            ))}
          </FadeIn>
        )
      ) : reflections.length === 0 ? (
        <FadeIn order={1} style={styles.empty}>
          <View style={[styles.emptyIcon, { backgroundColor: colors.primarySoft }]}>
            <Icon name="albums-outline" size={28} color="primary" />
          </View>
          <ThemedText variant="heading" style={styles.centered}>
            Chats you save will show up here
          </ThemedText>
          <ThemedText color="textMuted" style={styles.centered}>
            Each one keeps its Clarity Card and the conversation it came from.
          </ThemedText>
          <Button
            testID="history-start"
            variant="secondary"
            label="Start a chat"
            onPress={() => startSession()}
          />
        </FadeIn>
      ) : (
        <>
          <FadeIn order={1}>
            <ProgressCounts progress={progressOf(reflections)} />
          </FadeIn>
          {/* A search still typed in stays on show, or its filter couldn't be cleared. */}
          {reflections.length >= SEARCH_FROM || query ? (
            <FadeIn order={2}>
              <View
                style={[
                  styles.search,
                  { backgroundColor: colors.surface, borderColor: colors.border },
                ]}>
                <Icon name="search" size={18} color="textMuted" />
                <TextInput
                  testID="history-search"
                  accessibilityLabel="Search your chats"
                  value={query}
                  onChangeText={setQuery}
                  placeholder="Search your chats"
                  placeholderTextColor={colors.textMuted}
                  selectionColor={colors.primary}
                  returnKeyType="search"
                  style={[
                    styles.searchInput,
                    typography.callout,
                    { color: colors.text },
                    Platform.OS === 'web' && styles.noOutline,
                  ]}
                />
              </View>
            </FadeIn>
          ) : null}
          <FadeIn order={3} style={styles.list}>
            {shown.length === 0 ? (
              <ThemedText color="textMuted">No chats match “{query.trim()}”.</ThemedText>
            ) : null}
            {shown.map((reflection, index) => {
              // Newest first, so a heading appears wherever the time group changes.
              const group = timeGroup(reflection.savedAt);
              const first = index === 0 || timeGroup(shown[index - 1].savedAt) !== group;
              return (
                <View key={reflection.id} style={styles.list}>
                  {first ? (
                    <ThemedText
                      variant="overline"
                      color="textMuted"
                      accessibilityRole="header"
                      style={index > 0 && styles.groupGap}>
                      {group.toUpperCase()}
                    </ThemedText>
                  ) : null}
                  <ReflectionRow
                    reflection={reflection}
                    due={due.has(reflection.id)}
                    onPress={() =>
                      router.push({ pathname: '/card/[id]', params: { id: reflection.id } })
                    }
                  />
                </View>
              );
            })}
          </FadeIn>
        </>
      )}
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  top: {
    gap: spacing.md,
  },
  empty: {
    alignItems: 'center',
    gap: spacing.sm,
    paddingTop: spacing.xl,
  },
  emptyIcon: {
    alignItems: 'center',
    borderRadius: radius.pill,
    height: 64,
    justifyContent: 'center',
    marginBottom: spacing.sm,
    width: 64,
  },
  centered: {
    textAlign: 'center',
  },
  search: {
    alignItems: 'center',
    borderRadius: radius.pill,
    borderWidth: StyleSheet.hairlineWidth,
    flexDirection: 'row',
    gap: spacing.sm,
    minHeight: 48,
    paddingHorizontal: spacing.md,
  },
  searchInput: {
    flex: 1,
    minHeight: 44,
  },
  // React Native's types don't model 'none'; this style only ever applies on web.
  noOutline: { outlineStyle: 'none' } as unknown as TextStyle,
  list: {
    gap: spacing.sm,
  },
  groupGap: {
    marginTop: spacing.sm,
  },
});

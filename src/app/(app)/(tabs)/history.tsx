import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Platform, StyleSheet, TextInput, type TextStyle, View } from 'react-native';

import { AppScreen } from '@/components/app-screen';
import { Button } from '@/components/button';
import { FadeIn } from '@/components/fade-in';
import { Icon } from '@/components/icon';
import { ThemedText } from '@/components/themed-text';
import { useStartSession } from '@/features/reflect/use-start-session';
import { ProgressCounts } from '@/features/reflections/components/progress-counts';
import { ReflectionRow } from '@/features/reflections/components/reflection-row';
import { dueRevisits, progressOf, useReflectionsStore } from '@/features/reflections/store';
import type { Reflection } from '@/features/reflections/types';
import { useTheme } from '@/hooks/use-theme';
import { radius, spacing, typography } from '@/theme/tokens';

/** Search shows up once there are enough cards to need it. */
const SEARCH_FROM = 4;

function matches(reflection: Reflection, query: string): boolean {
  const words = [
    reflection.title,
    reflection.summary,
    reflection.words.text,
    reflection.nextStep?.note ?? '',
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

/** Every saved card, newest first, with plain counts of what the person has done. */
export default function HistoryScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const startSession = useStartSession();
  const reflections = useReflectionsStore((state) => state.reflections);
  const [query, setQuery] = useState('');
  const due = new Set(dueRevisits(reflections).map((reflection) => reflection.id));
  const shown = query.trim() ? reflections.filter((r) => matches(r, query)) : reflections;

  return (
    <AppScreen tab>
      <FadeIn order={0}>
        <ThemedText variant="title" accessibilityRole="header">
          History
        </ThemedText>
      </FadeIn>

      {reflections.length === 0 ? (
        <FadeIn order={1} style={styles.empty}>
          <View style={[styles.emptyIcon, { backgroundColor: colors.primarySoft }]}>
            <Icon name="albums-outline" size={28} color="primary" />
          </View>
          <ThemedText variant="heading" style={styles.centered}>
            Cards you save will show up here
          </ThemedText>
          <ThemedText color="textMuted" style={styles.centered}>
            Each one keeps what happened, what you felt, and the step you chose.
          </ThemedText>
          <Button
            testID="history-start"
            variant="secondary"
            label="Start a clarity session"
            onPress={() => startSession()}
          />
        </FadeIn>
      ) : (
        <>
          <FadeIn order={1}>
            <ProgressCounts progress={progressOf(reflections)} />
          </FadeIn>
          {reflections.length >= SEARCH_FROM ? (
            <FadeIn order={2}>
              <View
                style={[
                  styles.search,
                  { backgroundColor: colors.surface, borderColor: colors.border },
                ]}>
                <Icon name="search" size={18} color="textMuted" />
                <TextInput
                  testID="history-search"
                  accessibilityLabel="Search your cards"
                  value={query}
                  onChangeText={setQuery}
                  placeholder="Search your cards"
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
              <ThemedText color="textMuted">No cards match “{query.trim()}”.</ThemedText>
            ) : null}
            {shown.map((reflection) => (
              <ReflectionRow
                key={reflection.id}
                reflection={reflection}
                due={due.has(reflection.id)}
                onPress={() =>
                  router.push({ pathname: '/card/[id]', params: { id: reflection.id } })
                }
              />
            ))}
          </FadeIn>
        </>
      )}
    </AppScreen>
  );
}

const styles = StyleSheet.create({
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
});

import { useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { FadeIn } from '@/components/fade-in';
import { ThemedText } from '@/components/themed-text';
import { DemoBadge } from '@/features/reflect/components/demo-badge';
import { FlagButton } from '@/features/reflect/components/flag-button';
import { LineList } from '@/features/reflect/components/line-list';
import { SessionFrame, SessionGone, StepHeader } from '@/features/reflect/components/session-frame';
import { useSessionStore } from '@/features/reflect/session-store';
import type { LineSide } from '@/features/reflect/types';
import { useTheme } from '@/hooks/use-theme';
import { radius, spacing } from '@/theme/tokens';

/**
 * Facts and assumptions, side by side in one list each. The person has the final say on every
 * line: reword it, move it across, remove it, or add their own.
 */
export default function SortScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const clarity = useSessionStore((state) => state.clarity);
  const lines = useSessionStore((state) => state.lines);

  if (!clarity) {
    return <SessionGone />;
  }

  const known = lines.filter((line) => line.side === 'known');
  const assumed = lines.filter((line) => line.side === 'assumed');
  const edit = (id: string) => router.push({ pathname: '/session/edit-line', params: { id } });
  const add = (side: LineSide) => router.push({ pathname: '/session/edit-line', params: { side } });

  return (
    <SessionFrame
      step="sort"
      footer={
        <Button
          testID="sort-continue"
          label="Continue"
          icon="arrow-forward"
          onPress={() =>
            router.push(
              clarity.perspectives.length > 0 ? '/session/perspectives' : '/session/next-step',
            )
          }
        />
      }>
      <DemoBadge />
      <FadeIn order={0}>
        <StepHeader
          title="What you know, and what you might be assuming"
          line="Tap a line to change it, or move it to the other list."
        />
      </FadeIn>
      <FadeIn order={1}>
        <LineList
          testID="known-list"
          title="What you know"
          hint="Things you saw, heard or were told"
          lines={known}
          empty="Nothing here yet."
          addLabel="Add something you know"
          onEdit={(line) => edit(line.id)}
          onAdd={() => add('known')}
        />
      </FadeIn>
      <FadeIn order={2}>
        <LineList
          testID="assumed-list"
          title="What you might be assuming"
          hint="Guesses, readings and worries"
          lines={assumed}
          empty="Nothing here. Is there a story you’re telling yourself about why it happened?"
          addLabel="Add an assumption"
          onEdit={(line) => edit(line.id)}
          onAdd={() => add('assumed')}
        />
      </FadeIn>
      {clarity.unknowns.length > 0 ? (
        <FadeIn order={3} style={styles.unknowns}>
          <ThemedText variant="heading" accessibilityRole="header">
            What you don’t know yet
          </ThemedText>
          {clarity.unknowns.map((unknown) => (
            <View key={unknown} style={styles.bullet}>
              <ThemedText variant="callout" color="textMuted">
                •
              </ThemedText>
              <ThemedText variant="callout" style={styles.flex}>
                {unknown}
              </ThemedText>
            </View>
          ))}
        </FadeIn>
      ) : null}
      <FadeIn order={4}>
        <View style={[styles.question, { backgroundColor: colors.primarySoft }]}>
          <ThemedText variant="overline" color="primary">
            A QUESTION WORTH ASKING YOURSELF
          </ThemedText>
          <ThemedText variant="bodyStrong">{clarity.honestQuestion}</ThemedText>
        </View>
      </FadeIn>
      <FlagButton place="sort" />
    </SessionFrame>
  );
}

const styles = StyleSheet.create({
  unknowns: {
    gap: spacing.xs + 2,
  },
  bullet: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  question: {
    borderRadius: radius.lg,
    gap: spacing.xs + 2,
    padding: spacing.md,
  },
  flex: {
    flex: 1,
  },
});

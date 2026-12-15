import { useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { AppScreen } from '@/components/app-screen';
import { Button } from '@/components/button';
import { FadeIn } from '@/components/fade-in';
import { Icon } from '@/components/icon';
import { PressableScale } from '@/components/pressable-scale';
import { ThemedText } from '@/components/themed-text';
import { UntangleMark } from '@/components/untangle-mark';
import { useOnboardingStore } from '@/features/onboarding/store';
import { freeSessionsLeft, FREE_SESSIONS_PER_MONTH, usePlansStore } from '@/features/plans/store';
import { startersFor } from '@/features/reflect/flow';
import { STARTERS } from '@/features/reflect/taxonomy';
import { useStartSession } from '@/features/reflect/use-start-session';
import { ReflectionRow } from '@/features/reflections/components/reflection-row';
import { dueRevisits, useReflectionsStore } from '@/features/reflections/store';
import { RevisitBanner } from '@/features/revisit/components/revisit-banner';
import { useTheme } from '@/hooks/use-theme';
import { radius, spacing } from '@/theme/tokens';

/**
 * Home: one clear way to start, a few gentle prompts, and recent cards. Nothing here measures
 * time in the app or asks anyone to come back.
 */
export default function HomeScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const startSession = useStartSession();
  const interests = useOnboardingStore((state) => state.interests);
  const left = usePlansStore((state) => freeSessionsLeft(state));
  const reflections = useReflectionsStore((state) => state.reflections);
  const due = new Set(dueRevisits(reflections).map((reflection) => reflection.id));
  const recent = reflections.slice(0, 2);

  return (
    <AppScreen tab>
      <FadeIn order={0} style={styles.brand}>
        <View style={styles.brandRow}>
          <View style={[styles.mark, { backgroundColor: colors.primary }]}>
            <UntangleMark size={18} />
          </View>
          <ThemedText variant="label" color="primary">
            Nobody Gets Me
          </ThemedText>
        </View>
        <ThemedText variant="display" accessibilityRole="header">
          Clarity before you react.
        </ThemedText>
      </FadeIn>

      <RevisitBanner />

      <FadeIn order={1}>
        <View
          style={[
            styles.primary,
            { backgroundColor: colors.surface, boxShadow: `0 12px 32px ${colors.shadowFloat}` },
          ]}>
          <View style={styles.primaryCopy}>
            <ThemedText variant="heading" accessibilityRole="header">
              What’s on your mind?
            </ThemedText>
            <ThemedText variant="callout" color="textMuted">
              Talk through a confusing situation, one step at a time.
            </ThemedText>
          </View>
          <Button
            testID="start-session"
            label="Start a clarity session"
            icon="arrow-forward"
            onPress={() => startSession()}
          />
          <ThemedText
            testID="sessions-left"
            variant="caption"
            color="textMuted"
            style={styles.centered}>
            {left > 0
              ? `${left} of ${FREE_SESSIONS_PER_MONTH} free sessions left this month`
              : `You’ve used this month’s ${FREE_SESSIONS_PER_MONTH} free sessions`}
          </ThemedText>
        </View>
      </FadeIn>

      <FadeIn order={2} style={styles.prompts}>
        <ThemedText variant="overline" color="textMuted">
          OR START WITH
        </ThemedText>
        {startersFor(interests).map((index) => (
          <PressableScale
            key={STARTERS[index].prompt}
            testID={`home-prompt-${index}`}
            accessibilityRole="button"
            accessibilityLabel={STARTERS[index].prompt}
            accessibilityHint="Starts a clarity session"
            onPress={() => startSession(index)}
            style={[
              styles.prompt,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}>
            <ThemedText variant="callout" style={styles.flex}>
              {STARTERS[index].prompt}
            </ThemedText>
            <Icon name="arrow-forward" size={16} color="textMuted" />
          </PressableScale>
        ))}
      </FadeIn>

      {recent.length > 0 ? (
        <FadeIn order={3} style={styles.recent}>
          <View style={styles.recentHeader}>
            <ThemedText variant="heading" accessibilityRole="header">
              Recent cards
            </ThemedText>
            <Button
              testID="see-history"
              variant="quiet"
              label="See all"
              onPress={() => router.navigate('/history')}
            />
          </View>
          {recent.map((reflection) => (
            <ReflectionRow
              key={reflection.id}
              reflection={reflection}
              due={due.has(reflection.id)}
              onPress={() => router.push({ pathname: '/card/[id]', params: { id: reflection.id } })}
            />
          ))}
        </FadeIn>
      ) : null}
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  brand: {
    gap: spacing.sm,
  },
  brandRow: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: spacing.sm,
  },
  mark: {
    alignItems: 'center',
    borderRadius: radius.pill,
    height: 28,
    justifyContent: 'center',
    width: 28,
  },
  primary: {
    borderRadius: radius.lg,
    gap: spacing.md,
    padding: spacing.lg,
  },
  primaryCopy: {
    gap: spacing.xs,
  },
  centered: {
    textAlign: 'center',
  },
  prompts: {
    gap: spacing.sm,
  },
  prompt: {
    alignItems: 'center',
    borderRadius: radius.md,
    borderWidth: StyleSheet.hairlineWidth,
    flexDirection: 'row',
    gap: spacing.sm,
    minHeight: 52,
    paddingHorizontal: spacing.md,
  },
  recent: {
    gap: spacing.sm,
  },
  recentHeader: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginRight: -spacing.md,
  },
  flex: {
    flex: 1,
  },
});

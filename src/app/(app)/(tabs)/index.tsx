import { useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import {
  useOnboardingStore,
  usePlansStore,
  useReflectionsStore,
  useSessionStore,
} from '@/composition/stores';
import { startersFor } from '@/domain/clarity/starters';
import { STARTERS } from '@/domain/clarity/taxonomy';
import { FREE_SESSIONS_PER_MONTH, freeSessionsLeft } from '@/domain/plans/plans';
import { AppScreen } from '@/presentation/components/app-screen';
import { FadeIn } from '@/presentation/components/fade-in';
import { HeroPanel } from '@/presentation/components/hero-panel';
import { Icon, type IconName } from '@/presentation/components/icon';
import { PressableScale } from '@/presentation/components/pressable-scale';
import { SettingsButton } from '@/presentation/components/settings-button';
import { ThemedText } from '@/presentation/components/themed-text';
import { UntangleMark } from '@/presentation/components/untangle-mark';
import { CallButton } from '@/presentation/features/calls/components/call-button';
import { useStartSession } from '@/presentation/features/reflect/use-start-session';
import { ReflectionRow } from '@/presentation/features/reflections/components/reflection-row';
import { RevisitBanner } from '@/presentation/features/revisit/components/revisit-banner';
import { useTheme } from '@/presentation/hooks/use-theme';
import { greeting } from '@/presentation/lib/dates';
import type { ColorName } from '@/presentation/theme/colors';
import { elevation, radius, spacing } from '@/presentation/theme/tokens';

/** How each starter looks, in the order the domain lists them. */
const STARTER_LOOK: { icon: IconName; tint: ColorName }[] = [
  { icon: 'repeat-outline', tint: 'peach' },
  { icon: 'hourglass-outline', tint: 'butter' },
  { icon: 'people-outline', tint: 'mint' },
  { icon: 'chatbubble-ellipses-outline', tint: 'lavender' },
];

/**
 * Home: one clear way to start, a few gentle prompts, and the person's own latest card. Nothing
 * here measures time in the app or asks anyone to come back.
 */
export default function HomeScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const startSession = useStartSession();
  const interests = useOnboardingStore((state) => state.interests);
  const left = usePlansStore((state) => freeSessionsLeft(state));
  const latest = useReflectionsStore((state) => state.reflections[0]);
  // A chat that's been started but not finished stays in memory while the app is open.
  const chatOpen = useSessionStore(
    (state) =>
      state.stage !== 'done' &&
      state.stage !== 'support' &&
      state.messages.some((message) => message.from === 'you'),
  );

  return (
    <AppScreen tab left={<SettingsButton />} right={<CallButton />}>
      <FadeIn order={0} style={styles.brand}>
        <View style={styles.brandRow}>
          <View style={[styles.mark, { backgroundColor: colors.primary }]}>
            <UntangleMark size={18} />
          </View>
          <ThemedText variant="label" color="primary">
            Clarity before you react.
          </ThemedText>
        </View>
        <ThemedText variant="display" accessibilityRole="header">
          {greeting()}
        </ThemedText>
      </FadeIn>

      <RevisitBanner />

      <FadeIn order={1} style={styles.start}>
        <HeroPanel style={styles.hero}>
          <View style={styles.heroCopy}>
            <ThemedText variant="title" color="onStage" accessibilityRole="header">
              What’s on your mind?
            </ThemedText>
            <ThemedText variant="callout" color="onStageMuted">
              Talk through a confusing situation, one step at a time.
            </ThemedText>
          </View>
          {chatOpen ? (
            <PressableScale
              testID="continue-chat"
              accessibilityRole="button"
              accessibilityLabel="Continue your chat"
              onPress={() => router.navigate('/chat')}
              style={[styles.field, { backgroundColor: colors.surface }]}>
              <ThemedText variant="bodyStrong" style={styles.flex}>
                Continue your chat
              </ThemedText>
              <View style={[styles.go, { backgroundColor: colors.primary }]}>
                <Icon name="arrow-forward" size={20} color="onPrimary" />
              </View>
            </PressableScale>
          ) : (
            // It looks like the message box it opens, so starting is one tap and no decision.
            <PressableScale
              testID="start-session"
              accessibilityRole="button"
              accessibilityLabel="Start a clarity session"
              onPress={() => startSession()}
              style={[styles.field, { backgroundColor: colors.surface }]}>
              <ThemedText variant="body" color="textMuted" numberOfLines={1} style={styles.flex}>
                Write what happened…
              </ThemedText>
              <View style={[styles.go, { backgroundColor: colors.primary }]}>
                <Icon name="arrow-forward" size={20} color="onPrimary" />
              </View>
            </PressableScale>
          )}
        </HeroPanel>
        <ThemedText
          testID="sessions-left"
          variant="caption"
          color="textMuted"
          style={styles.centered}>
          {left > 0
            ? `${left} of ${FREE_SESSIONS_PER_MONTH} free sessions left this month`
            : `You’ve used this month’s ${FREE_SESSIONS_PER_MONTH} free sessions`}
        </ThemedText>
      </FadeIn>

      <FadeIn order={2} style={styles.section}>
        <ThemedText variant="overline" color="textMuted" accessibilityRole="header">
          OR START WITH
        </ThemedText>
        {startersFor(interests).map((index) => {
          const look = STARTER_LOOK[index % STARTER_LOOK.length];
          return (
            <PressableScale
              key={STARTERS[index].prompt}
              testID={`home-prompt-${index}`}
              accessibilityRole="button"
              accessibilityLabel={STARTERS[index].prompt}
              accessibilityHint="Starts a clarity session"
              onPress={() => startSession(index)}
              style={[
                styles.prompt,
                { backgroundColor: colors.surface, boxShadow: elevation.raised },
              ]}>
              <View style={[styles.badge, { backgroundColor: colors[look.tint] }]}>
                <Icon name={look.icon} size={18} />
              </View>
              <ThemedText variant="callout" style={styles.flex}>
                {STARTERS[index].prompt}
              </ThemedText>
              <Icon name="chevron-forward" size={16} color="textMuted" />
            </PressableScale>
          );
        })}
      </FadeIn>

      {latest ? (
        <FadeIn order={3} style={styles.section}>
          <ThemedText variant="overline" color="textMuted" accessibilityRole="header">
            YOUR LATEST CARD
          </ThemedText>
          <ReflectionRow
            testID="home-latest-card"
            reflection={latest}
            onPress={() => router.push({ pathname: '/card/[id]', params: { id: latest.id } })}
          />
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
  start: {
    gap: spacing.sm + spacing.xs,
  },
  hero: {
    gap: spacing.lg,
    padding: spacing.lg,
  },
  heroCopy: {
    gap: spacing.sm,
  },
  field: {
    alignItems: 'center',
    borderRadius: radius.pill,
    flexDirection: 'row',
    gap: spacing.sm,
    minHeight: 60,
    paddingLeft: spacing.lg,
    paddingRight: spacing.sm,
  },
  go: {
    alignItems: 'center',
    borderRadius: radius.pill,
    height: 44,
    justifyContent: 'center',
    width: 44,
  },
  centered: {
    textAlign: 'center',
  },
  section: {
    gap: spacing.sm,
  },
  prompt: {
    alignItems: 'center',
    borderRadius: radius.lg,
    flexDirection: 'row',
    gap: spacing.sm + spacing.xs,
    minHeight: 60,
    paddingHorizontal: spacing.sm + spacing.xs,
    paddingVertical: spacing.sm,
  },
  badge: {
    alignItems: 'center',
    borderRadius: radius.pill,
    height: 36,
    justifyContent: 'center',
    width: 36,
  },
  flex: {
    flex: 1,
  },
});

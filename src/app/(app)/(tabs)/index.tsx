import { useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { usePlansStore, useSessionStore } from '@/composition/stores';
import { FREE_SESSIONS_PER_MONTH, freeSessionsLeft } from '@/domain/plans/plans';
import { AppScreen } from '@/presentation/components/app-screen';
import { FadeIn } from '@/presentation/components/fade-in';
import { HeroPanel } from '@/presentation/components/hero-panel';
import { Icon } from '@/presentation/components/icon';
import { PressableScale } from '@/presentation/components/pressable-scale';
import { SettingsButton } from '@/presentation/components/settings-button';
import { ThemedText } from '@/presentation/components/themed-text';
import { UntangleMark } from '@/presentation/components/untangle-mark';
import { CallButton } from '@/presentation/features/calls/components/call-button';
import { QuoteCard } from '@/presentation/features/home/components/quote-card';
import { PauseCard } from '@/presentation/features/pause/components/pause-card';
import { useStartSession } from '@/presentation/features/reflect/use-start-session';
import { RevisitBanner } from '@/presentation/features/revisit/components/revisit-banner';
import { useTheme } from '@/presentation/hooks/use-theme';
import { greeting } from '@/presentation/lib/dates';
import { radius, spacing } from '@/presentation/theme/tokens';

/**
 * Home, top to bottom: a greeting, one clear way to start, and a moment for yourself (a
 * one-minute pause and a gentle thought). Nothing here measures time in the app or asks anyone
 * to come back.
 */
export default function HomeScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const startSession = useStartSession();
  const left = usePlansStore((state) => freeSessionsLeft(state));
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

      <FadeIn order={1}>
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
          <ThemedText
            testID="sessions-left"
            variant="caption"
            color="onStageMuted"
            style={styles.count}>
            {left > 0
              ? `${left} of ${FREE_SESSIONS_PER_MONTH} free sessions left this month`
              : `You’ve used this month’s ${FREE_SESSIONS_PER_MONTH} free sessions`}
          </ThemedText>
        </HeroPanel>
      </FadeIn>

      <FadeIn order={2} style={styles.section}>
        <ThemedText variant="overline" color="textMuted" accessibilityRole="header">
          TAKE A MOMENT
        </ThemedText>
        <PauseCard />
        <QuoteCard />
      </FadeIn>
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
  // Lined up with the words in the field above it.
  count: {
    marginTop: -spacing.sm,
    paddingLeft: spacing.lg,
  },
  section: {
    gap: spacing.sm + spacing.xs,
  },
  flex: {
    flex: 1,
  },
});

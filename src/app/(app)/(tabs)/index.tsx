import { useRouter } from 'expo-router';
import { StyleSheet, useWindowDimensions, View } from 'react-native';

import { useSessionStore } from '@/composition/stores';
import { AppScreen } from '@/presentation/components/app-screen';
import { Button } from '@/presentation/components/button';
import { FadeIn } from '@/presentation/components/fade-in';
import { ThemedText } from '@/presentation/components/themed-text';
import { UntangleMark } from '@/presentation/components/untangle-mark';
import { CallButton } from '@/presentation/features/calls/components/call-button';
import { TalkCard } from '@/presentation/features/calls/components/talk-card';
import { QuoteCard } from '@/presentation/features/home/components/quote-card';
import { PauseCard } from '@/presentation/features/pause/components/pause-card';
import { useStartSession } from '@/presentation/features/reflect/use-start-session';
import { RevisitBanner } from '@/presentation/features/revisit/components/revisit-banner';
import { useTheme } from '@/presentation/hooks/use-theme';
import { greeting } from '@/presentation/lib/dates';
import { largeText, radius, spacing } from '@/presentation/theme/tokens';

/**
 * Home, top to bottom: a greeting, a gentle thought for today, one clear way to start, and two
 * tiles: the one-minute pause, and talking it out loud. Nothing here measures time in the app or asks anyone to come back.
 */
export default function HomeScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const startSession = useStartSession();
  // Side by side, larger words would break in the middle.
  const stacked = useWindowDimensions().fontScale >= largeText;
  // A chat that's been started but not finished stays in memory while the app is open.
  const chatOpen = useSessionStore(
    (state) =>
      state.stage !== 'done' &&
      state.stage !== 'support' &&
      state.messages.some((message) => message.from === 'you'),
  );

  return (
    <AppScreen tab right={<CallButton />}>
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
        <QuoteCard />
      </FadeIn>

      <FadeIn order={2}>
        {chatOpen ? (
          <Button
            testID="continue-chat"
            label="Continue your chat"
            icon="arrow-forward"
            onPress={() => router.navigate('/chat')}
          />
        ) : (
          <Button
            testID="start-session"
            label="Start a chat"
            icon="arrow-forward"
            onPress={() => startSession()}
          />
        )}
      </FadeIn>

      <FadeIn order={3} style={stacked ? styles.stacked : styles.sideBySide}>
        <View style={!stacked && styles.half}>
          <PauseCard />
        </View>
        <View style={!stacked && styles.half}>
          <TalkCard />
        </View>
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
  sideBySide: {
    flexDirection: 'row',
    gap: spacing.sm + spacing.xs,
  },
  stacked: {
    gap: spacing.sm + spacing.xs,
  },
  half: {
    flex: 1,
  },
});

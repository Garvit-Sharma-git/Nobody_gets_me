import { StyleSheet, View } from 'react-native';

import { useOnboardingStore, usePlansStore } from '@/composition/stores';
import { startersFor } from '@/domain/clarity/starters';
import { STARTERS } from '@/domain/clarity/taxonomy';
import { FREE_SESSIONS_PER_MONTH, freeSessionsLeft } from '@/domain/plans/plans';
import { AppScreen } from '@/presentation/components/app-screen';
import { Button } from '@/presentation/components/button';
import { FadeIn } from '@/presentation/components/fade-in';
import { Icon } from '@/presentation/components/icon';
import { PressableScale } from '@/presentation/components/pressable-scale';
import { SettingsButton } from '@/presentation/components/settings-button';
import { ThemedText } from '@/presentation/components/themed-text';
import { UntangleMark } from '@/presentation/components/untangle-mark';
import { CallButton } from '@/presentation/features/calls/components/call-button';
import { useStartSession } from '@/presentation/features/reflect/use-start-session';
import { RevisitBanner } from '@/presentation/features/revisit/components/revisit-banner';
import { useTheme } from '@/presentation/hooks/use-theme';
import { radius, spacing } from '@/presentation/theme/tokens';

/**
 * Home: one clear way to start, and a few gentle prompts. Nothing here measures time in the app
 * or asks anyone to come back.
 */
export default function HomeScreen() {
  const { colors } = useTheme();
  const startSession = useStartSession();
  const interests = useOnboardingStore((state) => state.interests);
  const left = usePlansStore((state) => freeSessionsLeft(state));

  return (
    <AppScreen tab left={<SettingsButton />} right={<CallButton />}>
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
  flex: {
    flex: 1,
  },
});

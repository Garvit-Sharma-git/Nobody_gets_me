import { StyleSheet, View } from 'react-native';

import { FadeIn } from '@/presentation/components/fade-in';
import { Icon } from '@/presentation/components/icon';
import { PopIn } from '@/presentation/components/pop-in';
import { ThemedText } from '@/presentation/components/themed-text';
import { Stage, useStageHeight } from '@/presentation/features/onboarding/components/stage';
import type { ExampleCard } from '@/presentation/features/onboarding/content';
import { useTheme } from '@/presentation/hooks/use-theme';
import { radius, spacing } from '@/presentation/theme/tokens';

/** A small Clarity Card that lands, then fills in line by line. Always labelled as an example. */
export function ExampleCardScene({ card }: { card: ExampleCard }) {
  const { colors } = useTheme();
  const minHeight = useStageHeight();
  return (
    <Stage style={[styles.stage, { minHeight }]}>
      <PopIn delay={120}>
        <View
          testID="example-card"
          accessible
          accessibilityLabel={`Example card: ${card.title}. What I know: ${card.known} What I may be assuming: ${card.assumed} My next step: ${card.next}`}
          style={[styles.card, { backgroundColor: colors.surface }]}>
          <FadeIn order={3} style={styles.header}>
            <ThemedText variant="overline" color="textMuted">
              EXAMPLE CARD
            </ThemedText>
            <ThemedText variant="title">{card.title}</ThemedText>
          </FadeIn>
          <FadeIn order={7} style={styles.section}>
            <ThemedText variant="overline" color="textMuted">
              WHAT I KNOW
            </ThemedText>
            <ThemedText variant="callout">{card.known}</ThemedText>
          </FadeIn>
          <FadeIn order={11} style={styles.section}>
            <ThemedText variant="overline" color="textMuted">
              WHAT I MAY BE ASSUMING
            </ThemedText>
            <ThemedText variant="callout">{card.assumed}</ThemedText>
          </FadeIn>
          <FadeIn order={15} style={[styles.next, { backgroundColor: colors.primarySoft }]}>
            <Icon name="footsteps-outline" size={20} color="primary" />
            <View style={styles.flex}>
              <ThemedText variant="overline" color="primary">
                MY NEXT STEP
              </ThemedText>
              <ThemedText variant="label">{card.next}</ThemedText>
            </View>
          </FadeIn>
        </View>
      </PopIn>
    </Stage>
  );
}

const styles = StyleSheet.create({
  stage: {
    justifyContent: 'center',
    padding: spacing.md,
  },
  card: {
    borderRadius: radius.lg,
    gap: spacing.sm + spacing.xs,
    padding: spacing.md + spacing.xs,
    transform: [{ rotate: '-1.5deg' }],
  },
  header: {
    gap: spacing.xs,
  },
  section: {
    gap: 2,
  },
  next: {
    alignItems: 'center',
    borderRadius: radius.md,
    flexDirection: 'row',
    gap: spacing.sm + spacing.xs,
    padding: spacing.sm + spacing.xs,
  },
  flex: {
    flex: 1,
    gap: 2,
  },
});

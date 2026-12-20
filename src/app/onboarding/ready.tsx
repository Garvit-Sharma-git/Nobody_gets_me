import { StyleSheet } from 'react-native';

import { useOnboardingStore } from '@/composition/stores';
import { Button } from '@/presentation/components/button';
import { FadeIn } from '@/presentation/components/fade-in';
import { ThemedText } from '@/presentation/components/themed-text';
import { ExampleCardScene } from '@/presentation/features/onboarding/components/example-card';
import { OnboardingScreen } from '@/presentation/features/onboarding/components/onboarding-screen';
import { DEFAULT_PAYOFF, exampleCardFor, HABITS } from '@/presentation/features/onboarding/content';
import { spacing } from '@/presentation/theme/tokens';

/**
 * The last step: what a session ends with, in words that fit what the person picked. Finishing
 * opens the app through the route guards, in the chat or on Home.
 */
export default function ReadyScreen() {
  const habit = useOnboardingStore((state) => state.habit);
  const interests = useOnboardingStore((state) => state.interests);
  const complete = useOnboardingStore((state) => state.complete);

  return (
    <OnboardingScreen
      step="ready"
      footer={
        <>
          <Button
            testID="ready-start"
            label="Start my first session"
            icon="arrow-forward"
            haptic="success"
            sound="done"
            onPress={() => complete(interests, { startSession: true })}
          />
          <Button
            testID="ready-home"
            variant="quiet"
            label="Look around first"
            onPress={() => complete(interests)}
          />
        </>
      }>
      <FadeIn order={0} style={styles.header}>
        <ThemedText variant="title" accessibilityRole="header">
          {habit ? HABITS[habit].payoff : DEFAULT_PAYOFF}
        </ThemedText>
        <ThemedText color="textMuted">Say what happened. Get a card like this.</ThemedText>
      </FadeIn>
      <ExampleCardScene card={exampleCardFor(interests)} />
    </OnboardingScreen>
  );
}

const styles = StyleSheet.create({
  header: {
    gap: spacing.xs,
  },
});

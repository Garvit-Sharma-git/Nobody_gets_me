import { StyleSheet } from 'react-native';

import { Button } from '@/components/button';
import { FadeIn } from '@/components/fade-in';
import { ThemedText } from '@/components/themed-text';
import { ExampleCardScene } from '@/features/onboarding/components/example-card';
import { OnboardingScreen } from '@/features/onboarding/components/onboarding-screen';
import { DEFAULT_PAYOFF, exampleCardFor, HABITS } from '@/features/onboarding/content';
import { useOnboardingStore } from '@/features/onboarding/store';
import { spacing } from '@/theme/tokens';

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

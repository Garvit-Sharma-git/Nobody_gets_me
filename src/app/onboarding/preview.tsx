import { StyleSheet } from 'react-native';

import { useOnboardingStore } from '@/composition/stores';
import { Button } from '@/presentation/components/button';
import { FadeIn } from '@/presentation/components/fade-in';
import { PopIn } from '@/presentation/components/pop-in';
import { ThemedText } from '@/presentation/components/themed-text';
import { OnboardingScreen } from '@/presentation/features/onboarding/components/onboarding-screen';
import { CARD_EXPLAINERS, previewCardFor } from '@/presentation/features/onboarding/content';
import { useGoToStep } from '@/presentation/features/onboarding/navigation';
import { ClarityCardView } from '@/presentation/features/reflect/components/clarity-card-view';
import { spacing } from '@/presentation/theme/tokens';

/**
 * What a session ends with: the real Clarity Card, filled in with a made-up situation close to
 * what the person picked, and labelled as an example. Each part's label can be tapped to say what
 * it means. Nothing here is generated or sent anywhere.
 */
export default function PreviewScreen() {
  const goTo = useGoToStep();
  const interests = useOnboardingStore((state) => state.interests);
  const mode = useOnboardingStore((state) => state.supportMode);

  return (
    <OnboardingScreen
      step="preview"
      footer={
        <>
          <ThemedText variant="caption" color="textMuted" style={styles.centered}>
            That’s the difference between replaying a situation and understanding it.
          </ThemedText>
          <Button
            testID="preview-continue"
            label="Continue"
            icon="arrow-forward"
            haptic="confirm"
            onPress={() => goTo('evening')}
          />
        </>
      }>
      <FadeIn order={0} style={styles.header}>
        <ThemedText variant="title" accessibilityRole="header">
          Imagine seeing things this clearly.
        </ThemedText>
        <ThemedText color="textMuted">
          Here’s what happens when you untangle a situation.
        </ThemedText>
      </FadeIn>
      {/* The one moment of delight here: the card lands. */}
      <PopIn delay={160}>
        <ClarityCardView card={previewCardFor(interests, mode)} example explain={CARD_EXPLAINERS} />
      </PopIn>
    </OnboardingScreen>
  );
}

const styles = StyleSheet.create({
  header: {
    gap: spacing.xs,
  },
  centered: {
    textAlign: 'center',
  },
});

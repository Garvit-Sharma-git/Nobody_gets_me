import { Redirect } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { ENABLE_PLUS_PURCHASES } from '@/config/features';
import type { PlanId } from '@/domain/plans/plans';
import { Button } from '@/presentation/components/button';
import { FadeIn } from '@/presentation/components/fade-in';
import { ThemedText } from '@/presentation/components/themed-text';
import { OnboardingScreen } from '@/presentation/features/onboarding/components/onboarding-screen';
import { STEP_HREF, useGoToStep } from '@/presentation/features/onboarding/navigation';
import { PlanChoice } from '@/presentation/features/plans/components/plan-choice';
import { useEntitlement, usePurchase } from '@/presentation/features/plans/use-entitlement';
import { spacing } from '@/presentation/theme/tokens';

/**
 * Kept for when subscriptions launch, and not part of onboarding today: Plus will be offered
 * after someone's first real Clarity Card (docs/plans.md). While `ENABLE_PLUS_PURCHASES` is off, a
 * link here goes Home and nothing about plans is shown.
 *
 * When it's on: Free is always one tap away and needs no payment details; nothing starts by
 * itself. "Unlock Plus" opens the store's own checkout, and only the store's yes grants Plus. A
 * cancelled or failed checkout says so plainly and leaves Free as it was. Someone who already has
 * Plus skips it.
 */
export default function PlusScreen() {
  if (!ENABLE_PLUS_PURCHASES) {
    return <Redirect href="/" />;
  }
  return <PlusChoice />;
}

function PlusChoice() {
  const goTo = useGoToStep();
  const plan = useEntitlement();
  const [chosen, setChosen] = useState<PlanId>('plus-yearly');
  const { buying, note, buy } = usePurchase(() => goTo('ready'));

  if (plan === 'plus') {
    return <Redirect href={STEP_HREF.ready} />;
  }

  return (
    <OnboardingScreen
      step={null}
      footer={
        <>
          {note ? (
            <FadeIn>
              <View accessibilityRole="alert">
                <ThemedText
                  testID="purchase-note"
                  variant="callout"
                  color="textMuted"
                  style={styles.centered}>
                  {note}
                </ThemedText>
              </View>
            </FadeIn>
          ) : null}
          <Button
            testID="unlock-plus"
            label={buying ? 'Opening checkout…' : 'Unlock Plus'}
            disabled={buying}
            onPress={() => void buy(chosen)}
          />
          <Button
            testID="continue-free"
            variant="secondary"
            label="Continue with Free"
            disabled={buying}
            onPress={() => goTo('ready')}
          />
        </>
      }>
      <FadeIn order={0} style={styles.header}>
        <ThemedText variant="title" accessibilityRole="header">
          There’s more room to untangle things.
        </ThemedText>
        <ThemedText color="textMuted">
          Keep making sense of the situations that matter to you.
        </ThemedText>
      </FadeIn>
      <PlanChoice chosen={chosen} onChoose={setChosen} />
      <ThemedText variant="caption" color="textMuted" style={styles.centered}>
        Help in a crisis and your saved cards are always free. Cancel any time.
      </ThemedText>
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

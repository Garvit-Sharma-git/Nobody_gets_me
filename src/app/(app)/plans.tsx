import { Redirect, useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { usePlansStore } from '@/composition/stores';
import { ENABLE_PLUS_PURCHASES } from '@/config/features';
import {
  FREE_SESSIONS_PER_MONTH,
  freeSessionsLeft,
  nextReset,
  type PlanId,
} from '@/domain/plans/plans';
import { AppScreen } from '@/presentation/components/app-screen';
import { Button } from '@/presentation/components/button';
import { FadeIn } from '@/presentation/components/fade-in';
import { IconButton } from '@/presentation/components/icon-button';
import { ThemedText } from '@/presentation/components/themed-text';
import { PlanChoice } from '@/presentation/features/plans/components/plan-choice';
import { useEntitlement, usePurchase } from '@/presentation/features/plans/use-entitlement';
import { spacing } from '@/presentation/theme/tokens';

/**
 * Plans, explained plainly. Kept for when subscriptions launch: while `ENABLE_PLUS_PURCHASES` is
 * off, this sheet never shows, and a link to it goes Home. When it's on, it appears from Settings
 * and when the free sessions run out; never in the middle of a session or on safety help, and
 * saved cards are never locked. Only the store's own yes grants Plus.
 */
export default function PlansScreen() {
  if (!ENABLE_PLUS_PURCHASES) {
    return <Redirect href="/" />;
  }
  return <Plans />;
}

function Plans() {
  const router = useRouter();
  const { reason } = useLocalSearchParams<{ reason?: string }>();
  const left = usePlansStore((state) => freeSessionsLeft(state));
  const plan = useEntitlement();
  const [chosen, setChosen] = useState<PlanId>('plus-yearly');
  const { buying, note, buy } = usePurchase(() => router.back());
  const resetOn = nextReset().toLocaleDateString('en-US', { month: 'long', day: 'numeric' });
  const limit = plan === 'free' && (reason === 'limit' || left === 0);

  return (
    <AppScreen
      ambient={false}
      left={<IconButton icon="close" label="Close" onPress={() => router.back()} />}
      footer={
        plan === 'plus' ? (
          <Button testID="plans-not-now" label="Done" onPress={() => router.back()} />
        ) : (
          <>
            {note ? (
              <View accessibilityRole="alert">
                <ThemedText
                  testID="purchase-note"
                  variant="callout"
                  color="textMuted"
                  style={styles.centered}>
                  {note}
                </ThemedText>
              </View>
            ) : null}
            <Button
              testID="choose-plus"
              label={buying ? 'Opening checkout…' : 'Unlock Plus'}
              disabled={buying}
              onPress={() => void buy(chosen)}
            />
            <Button
              testID="plans-not-now"
              variant="quiet"
              label={limit ? 'Not now' : 'Continue with Free'}
              disabled={buying}
              onPress={() => router.back()}
            />
          </>
        )
      }>
      <FadeIn order={0} style={styles.header}>
        <ThemedText variant="title" accessibilityRole="header">
          {plan === 'plus'
            ? 'You have Plus'
            : reason === 'limit'
              ? 'You’ve used this month’s free sessions'
              : 'Plans'}
        </ThemedText>
        <ThemedText color="textMuted">
          {plan === 'plus'
            ? 'Unlimited Clarity Sessions. Thank you for supporting the app.'
            : limit
              ? `Your ${FREE_SESSIONS_PER_MONTH} free sessions come back on ${resetOn}. Your saved cards are always yours to open.`
              : `${left} of ${FREE_SESSIONS_PER_MONTH} free sessions left this month.`}
        </ThemedText>
      </FadeIn>

      <PlanChoice chosen={chosen} onChoose={setChosen} current={plan} />

      <ThemedText variant="caption" color="textMuted" style={styles.centered}>
        Help in a crisis and your saved cards are always free. Cancel any time.
      </ThemedText>

      {__DEV__ ? (
        <Button
          testID="plans-dev-reset"
          variant="quiet"
          label="Developer: reset free sessions"
          onPress={() => usePlansStore.getState().reset()}
        />
      ) : null}
    </AppScreen>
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

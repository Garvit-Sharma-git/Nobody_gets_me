import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { usePlansStore } from '@/composition/stores';
import {
  FREE_INCLUDES,
  FREE_SESSIONS_PER_MONTH,
  freeSessionsLeft,
  nextReset,
  type PlanId,
  PLANS,
  PLUS_INCLUDES,
} from '@/domain/plans/plans';
import { AppScreen } from '@/presentation/components/app-screen';
import { Button } from '@/presentation/components/button';
import { FadeIn } from '@/presentation/components/fade-in';
import { Icon } from '@/presentation/components/icon';
import { IconButton } from '@/presentation/components/icon-button';
import { PressableScale } from '@/presentation/components/pressable-scale';
import { ThemedText } from '@/presentation/components/themed-text';
import { useTheme } from '@/presentation/hooks/use-theme';
import { radius, spacing } from '@/presentation/theme/tokens';

function Includes({ items }: { items: string[] }) {
  return (
    <View style={styles.includes}>
      {items.map((item) => (
        <View key={item} style={styles.include}>
          <Icon name="checkmark" size={16} color="primary" />
          <ThemedText variant="callout" style={styles.flex}>
            {item}
          </ThemedText>
        </View>
      ))}
    </View>
  );
}

/**
 * Plans, explained plainly. Shown when the free sessions run out or from Settings, never in the
 * middle of a session or on safety help, and saved cards are never locked.
 */
export default function PlansScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const { reason } = useLocalSearchParams<{ reason?: string }>();
  const left = usePlansStore((state) => freeSessionsLeft(state));
  const [chosen, setChosen] = useState<PlanId>('plus-yearly');
  const [asked, setAsked] = useState(false);
  const resetOn = nextReset().toLocaleDateString('en-US', { month: 'long', day: 'numeric' });

  return (
    <AppScreen
      ambient={false}
      left={<IconButton icon="close" label="Close" onPress={() => router.back()} />}
      footer={
        <>
          <Button testID="choose-plus" label="Continue with Plus" onPress={() => setAsked(true)} />
          <Button
            testID="plans-not-now"
            variant="quiet"
            label="Not now"
            onPress={() => router.back()}
          />
        </>
      }>
      <FadeIn order={0} style={styles.header}>
        <ThemedText variant="title" accessibilityRole="header">
          {reason === 'limit' ? 'You’ve used this month’s free sessions' : 'Plans'}
        </ThemedText>
        <ThemedText color="textMuted">
          {reason === 'limit' || left === 0
            ? `Your ${FREE_SESSIONS_PER_MONTH} free sessions come back on ${resetOn}. Your saved cards are always yours to open.`
            : `${left} of ${FREE_SESSIONS_PER_MONTH} free sessions left this month.`}
        </ThemedText>
      </FadeIn>

      <FadeIn order={1}>
        <View
          style={[styles.plan, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <ThemedText variant="heading">Free</ThemedText>
          <Includes items={FREE_INCLUDES} />
        </View>
      </FadeIn>

      <FadeIn order={2}>
        <View
          style={[styles.plan, { backgroundColor: colors.surface, borderColor: colors.primary }]}>
          <ThemedText variant="heading">Plus</ThemedText>
          <Includes items={PLUS_INCLUDES} />
          <View accessibilityRole="radiogroup" accessibilityLabel="Billing" style={styles.prices}>
            {PLANS.map((plan) => {
              const selected = chosen === plan.id;
              return (
                <PressableScale
                  key={plan.id}
                  testID={`plan-${plan.id}`}
                  accessibilityRole="radio"
                  accessibilityLabel={`${plan.name}, ${plan.price} ${plan.detail}`}
                  accessibilityState={{ checked: selected }}
                  onPress={() => setChosen(plan.id)}
                  style={[
                    styles.price,
                    {
                      backgroundColor: selected ? colors.primarySoft : colors.background,
                      borderColor: selected ? colors.primary : colors.border,
                    },
                  ]}>
                  <ThemedText variant="label">{plan.name}</ThemedText>
                  <ThemedText variant="heading">{plan.price}</ThemedText>
                  <ThemedText variant="caption" color="textMuted">
                    {plan.detail}
                  </ThemedText>
                </PressableScale>
              );
            })}
          </View>
        </View>
      </FadeIn>

      {asked ? (
        <ThemedText testID="payments-note" variant="callout" style={styles.centered}>
          Payments aren’t connected in this preview, so nothing was charged.
        </ThemedText>
      ) : null}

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
  plan: {
    borderRadius: radius.lg,
    borderWidth: 1.5,
    gap: spacing.sm + spacing.xs,
    padding: spacing.md,
  },
  includes: {
    gap: spacing.xs + 2,
  },
  include: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: spacing.sm,
  },
  prices: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  price: {
    borderRadius: radius.md,
    borderWidth: 1.5,
    flex: 1,
    gap: 2,
    padding: spacing.sm + spacing.xs,
  },
  centered: {
    textAlign: 'center',
  },
  flex: {
    flex: 1,
  },
});

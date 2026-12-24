import { StyleSheet, View } from 'react-native';

import {
  FREE_INCLUDES,
  type PlanId,
  PLANS,
  PLUS_INCLUDES,
  yearlySaving,
} from '@/domain/plans/plans';
import { FadeIn } from '@/presentation/components/fade-in';
import { Icon } from '@/presentation/components/icon';
import { PressableScale } from '@/presentation/components/pressable-scale';
import { ThemedText } from '@/presentation/components/themed-text';
import { useTheme } from '@/presentation/hooks/use-theme';
import { haptic } from '@/presentation/lib/haptics';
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
 * Free and Plus side by side, said plainly: what each includes as the app is built today, the
 * real prices, and the yearly saving worked out from them. No countdowns, no trials, and Free is
 * never hidden. Shared by onboarding's plans step and the plans sheet.
 */
export function PlanChoice({
  chosen,
  onChoose,
  current = 'free',
}: {
  chosen: PlanId;
  onChoose: (plan: PlanId) => void;
  /** The plan the store has confirmed, marked as the current one. */
  current?: 'free' | 'plus';
}) {
  const { colors } = useTheme();
  return (
    <>
      <FadeIn order={1}>
        <View
          testID="plan-free"
          style={[styles.plan, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <View style={styles.planHead}>
            <ThemedText variant="heading" style={styles.flex}>
              Free
            </ThemedText>
            <ThemedText variant="heading">$0</ThemedText>
          </View>
          {current === 'free' ? (
            <ThemedText variant="caption" color="textMuted">
              Your plan now
            </ThemedText>
          ) : null}
          <Includes items={FREE_INCLUDES} />
        </View>
      </FadeIn>

      <FadeIn order={2}>
        <View
          testID="plan-plus"
          style={[styles.plan, { backgroundColor: colors.surface, borderColor: colors.primary }]}>
          <View style={styles.planHead}>
            <ThemedText variant="heading" style={styles.flex}>
              Plus
            </ThemedText>
            {current === 'plus' ? (
              <ThemedText variant="caption" color="primary">
                Your plan now
              </ThemedText>
            ) : null}
          </View>
          <Includes items={PLUS_INCLUDES} />
          <View accessibilityRole="radiogroup" accessibilityLabel="Billing" style={styles.prices}>
            {PLANS.map((plan) => {
              const selected = chosen === plan.id;
              const saving = plan.id === 'plus-yearly' ? `Save ${yearlySaving()}%` : null;
              return (
                <PressableScale
                  key={plan.id}
                  testID={`plan-${plan.id}`}
                  accessibilityRole="radio"
                  accessibilityLabel={`${plan.name}, ${plan.price} ${plan.detail}${saving ? `. ${saving} compared with monthly` : ''}`}
                  accessibilityState={{ checked: selected }}
                  onPress={() => {
                    if (!selected) {
                      haptic('selection');
                    }
                    onChoose(plan.id);
                  }}
                  style={[
                    styles.price,
                    {
                      backgroundColor: selected ? colors.primarySoft : colors.background,
                      borderColor: selected ? colors.primary : colors.border,
                    },
                  ]}>
                  <View style={styles.priceHead}>
                    <ThemedText variant="label" style={styles.flex}>
                      {plan.name}
                    </ThemedText>
                    {saving ? (
                      <View style={[styles.saving, { backgroundColor: colors.mint }]}>
                        <ThemedText variant="overline">{saving.toUpperCase()}</ThemedText>
                      </View>
                    ) : null}
                  </View>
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
    </>
  );
}

const styles = StyleSheet.create({
  plan: {
    borderRadius: radius.lg,
    borderWidth: 1.5,
    gap: spacing.sm + spacing.xs,
    padding: spacing.md,
  },
  planHead: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: spacing.sm,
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
  priceHead: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: spacing.xs,
  },
  saving: {
    borderRadius: radius.pill,
    paddingHorizontal: spacing.xs + 2,
    paddingVertical: 2,
  },
  flex: {
    flex: 1,
  },
});

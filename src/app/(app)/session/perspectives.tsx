import { useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { FadeIn } from '@/components/fade-in';
import { Icon } from '@/components/icon';
import { PressableScale } from '@/components/pressable-scale';
import { ThemedText } from '@/components/themed-text';
import { DemoBadge } from '@/features/reflect/components/demo-badge';
import { FlagButton } from '@/features/reflect/components/flag-button';
import { SessionFrame, SessionGone, StepHeader } from '@/features/reflect/components/session-frame';
import { useSessionStore } from '@/features/reflect/session-store';
import { useTheme } from '@/hooks/use-theme';
import { haptic } from '@/lib/haptics';
import { radius, spacing } from '@/theme/tokens';

/**
 * A few other ways to see it. Not a verdict: the possibilities never force a positive reading,
 * never dismiss the worry, and never invent context. Skipped entirely when there's a safety
 * concern.
 */
export default function PerspectivesScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const clarity = useSessionStore((state) => state.clarity);
  const chosen = useSessionStore((state) => state.perspectiveIndex);
  const choose = useSessionStore((state) => state.choosePerspective);

  if (!clarity) {
    return <SessionGone />;
  }

  return (
    <SessionFrame
      step="perspectives"
      footer={
        <Button
          testID="perspectives-continue"
          label="Continue"
          icon="arrow-forward"
          onPress={() => router.push('/session/next-step')}
        />
      }>
      <DemoBadge />
      <FadeIn order={0}>
        <StepHeader
          title="A few other ways to see it"
          line="Based on what you’ve shared. None of these is the answer, and your worry may still be right."
        />
      </FadeIn>
      <FadeIn order={1} style={styles.list}>
        <ThemedText variant="caption" color="textMuted">
          Tap the one that feels most possible. It goes on your card.
        </ThemedText>
        <View accessibilityRole="radiogroup" accessibilityLabel="Perspectives" style={styles.list}>
          {clarity.perspectives.map((perspective, index) => {
            const selected = chosen === index;
            return (
              <PressableScale
                key={perspective}
                testID={`perspective-${index}`}
                accessibilityRole="radio"
                accessibilityLabel={perspective}
                accessibilityState={{ checked: selected }}
                pressedScale={0.98}
                onPress={() => {
                  if (!selected) {
                    haptic('selection');
                    choose(index);
                  }
                }}
                style={[
                  styles.option,
                  {
                    backgroundColor: selected ? colors.primarySoft : colors.surface,
                    borderColor: selected ? colors.primary : colors.border,
                  },
                ]}>
                <ThemedText variant="callout" style={styles.flex}>
                  {perspective}
                </ThemedText>
                <View
                  style={[
                    styles.radio,
                    { borderColor: selected ? colors.primary : colors.border },
                    selected && { backgroundColor: colors.primary },
                  ]}>
                  {selected ? <Icon name="checkmark" size={14} color="onPrimary" /> : null}
                </View>
              </PressableScale>
            );
          })}
        </View>
      </FadeIn>
      <FlagButton place="perspectives" />
    </SessionFrame>
  );
}

const styles = StyleSheet.create({
  list: {
    gap: spacing.sm,
  },
  option: {
    alignItems: 'center',
    borderRadius: radius.lg,
    borderWidth: 1.5,
    flexDirection: 'row',
    gap: spacing.sm + spacing.xs,
    padding: spacing.md,
  },
  radio: {
    alignItems: 'center',
    borderRadius: radius.pill,
    borderWidth: 1.5,
    height: 22,
    justifyContent: 'center',
    width: 22,
  },
  flex: {
    flex: 1,
  },
});

import { useRouter } from 'expo-router';
import { StyleSheet, TextInput, View } from 'react-native';

import { Button } from '@/components/button';
import { FadeIn } from '@/components/fade-in';
import { ThemedText } from '@/components/themed-text';
import { NextStepList } from '@/features/reflect/components/next-step-list';
import { SessionFrame, SessionGone, StepHeader } from '@/features/reflect/components/session-frame';
import { useSessionStore } from '@/features/reflect/session-store';
import { NEXT_STEPS } from '@/features/reflect/taxonomy';
import { HelplinePills } from '@/features/safety/helpline-pills';
import { localHelp } from '@/features/safety/helplines';
import { useTheme } from '@/hooks/use-theme';
import { radius, spacing, typography } from '@/theme/tokens';

/**
 * The person chooses what to do next. Six options, each explained neutrally, none chosen in
 * advance. The app never decides for them.
 */
export default function NextStepScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const clarity = useSessionStore((state) => state.clarity);
  const nextStep = useSessionStore((state) => state.nextStep);
  const setNextStep = useSessionStore((state) => state.setNextStep);

  if (!clarity) {
    return <SessionGone />;
  }

  return (
    <SessionFrame
      step="next-step"
      keyboard
      footer={
        <Button
          testID="make-card"
          label="Make my card"
          icon="arrow-forward"
          haptic="confirm"
          disabled={!nextStep}
          onPress={() => router.push('/session/card')}
        />
      }>
      <FadeIn order={0}>
        <StepHeader
          title="What feels right for now?"
          line="There’s no wrong choice, and you can change your mind later."
        />
      </FadeIn>
      {clarity.concern ? (
        <View style={[styles.safety, { backgroundColor: colors.roseSoft }]}>
          <ThemedText variant="caption">
            Whatever you choose, you don’t have to handle this alone.
          </ThemedText>
          <HelplinePills helplines={localHelp().abuse.slice(0, 2)} />
        </View>
      ) : null}
      <FadeIn order={1}>
        <NextStepList
          value={nextStep?.kind ?? null}
          onChange={(kind) =>
            setNextStep({ kind, note: nextStep?.kind === kind ? nextStep.note : '' })
          }
        />
      </FadeIn>
      {nextStep ? (
        <FadeIn style={styles.note}>
          <ThemedText variant="label">In your own words (optional)</ThemedText>
          <TextInput
            testID="next-step-note"
            accessibilityLabel="Your next step, in your own words"
            value={nextStep.note}
            onChangeText={(note) => setNextStep({ ...nextStep, note })}
            placeholder={NEXT_STEPS[nextStep.kind].example}
            placeholderTextColor={colors.textMuted}
            selectionColor={colors.primary}
            maxLength={140}
            style={[
              styles.input,
              typography.callout,
              { backgroundColor: colors.surface, borderColor: colors.border, color: colors.text },
            ]}
          />
        </FadeIn>
      ) : null}
    </SessionFrame>
  );
}

const styles = StyleSheet.create({
  safety: {
    borderRadius: radius.lg,
    gap: spacing.sm,
    padding: spacing.md,
  },
  note: {
    gap: spacing.xs + 2,
  },
  input: {
    borderRadius: radius.md,
    borderWidth: 1.5,
    minHeight: 48,
    paddingHorizontal: spacing.sm + spacing.xs,
  },
});

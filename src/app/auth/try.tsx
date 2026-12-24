import { useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import type { LineSide } from '@/domain/clarity/types';
import { Button } from '@/presentation/components/button';
import { FadeIn } from '@/presentation/components/fade-in';
import { Icon } from '@/presentation/components/icon';
import { PressableScale } from '@/presentation/components/pressable-scale';
import { ThemedText } from '@/presentation/components/themed-text';
import { OnboardingScreen } from '@/presentation/features/onboarding/components/onboarding-screen';
import { Stage } from '@/presentation/features/onboarding/components/stage';
import { EXERCISE } from '@/presentation/features/onboarding/content';
import { useTheme } from '@/presentation/hooks/use-theme';
import { announce } from '@/presentation/lib/announce';
import { haptic } from '@/presentation/lib/haptics';
import { sound } from '@/presentation/lib/sounds';
import { radius, spacing } from '@/presentation/theme/tokens';

/** One thought to pick, with what it is shown right under it once it's picked. */
function ThoughtOption({
  id,
  text,
  side,
  selected,
  onSelect,
}: {
  id: string;
  text: string;
  side: LineSide;
  selected: boolean;
  onSelect: () => void;
}) {
  const { colors } = useTheme();
  const feedback = EXERCISE.feedback[side];
  return (
    <PressableScale
      testID={`exercise-${id}`}
      accessibilityRole="radio"
      accessibilityState={{ checked: selected }}
      accessibilityLabel={selected ? `${text} ${feedback.title} ${feedback.line}` : text}
      pressedScale={0.98}
      onPress={onSelect}
      style={[
        styles.option,
        {
          backgroundColor: selected ? colors.primarySoft : colors.surface,
          borderColor: selected ? colors.primary : colors.border,
        },
      ]}>
      <View style={styles.optionRow}>
        <Icon
          name={selected ? 'radio-button-on' : 'radio-button-off'}
          size={22}
          color={selected ? 'primary' : 'textMuted'}
        />
        <ThemedText variant="bodyStrong" style={styles.flex}>
          “{text}”
        </ThemedText>
      </View>
      {selected ? (
        // Directly under the thought it's about, the same calm colour for a fact or a guess.
        <FadeIn style={styles.feedback}>
          <View style={styles.feedbackTitle}>
            <Icon
              name={side === 'known' ? 'eye-outline' : 'help-circle-outline'}
              size={18}
              color="primary"
            />
            <ThemedText testID="exercise-feedback" variant="label" color="primary">
              {feedback.title}
            </ThemedText>
          </View>
          <ThemedText variant="callout">{feedback.line}</ThemedText>
        </FadeIn>
      ) : null}
    </PressableScale>
  );
}

/**
 * Before signing up, the app's one big idea in about twenty seconds: someone hasn't replied, and
 * which of three thoughts is something you actually know. Any choice is fine, it can be changed,
 * and nothing about it is scored, kept or sent anywhere. Skip is always there.
 */
export default function ExerciseScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const [picked, setPicked] = useState<string | null>(null);
  const next = () => router.push('/auth/sign-up');

  const pick = (id: string, side: LineSide) => {
    if (picked === id) {
      return;
    }
    haptic('selection');
    // A thought finding its place.
    sound('settle');
    setPicked(id);
    const { title, line } = EXERCISE.feedback[side];
    announce(`${title} ${line}`);
  };

  return (
    <OnboardingScreen
      step={null}
      right={
        <Button
          testID="exercise-skip"
          variant="quiet"
          label="Skip"
          accessibilityHint="Goes on to making your account"
          onPress={next}
        />
      }
      footer={
        <>
          {picked ? (
            <FadeIn>
              <ThemedText
                testID="exercise-closing"
                variant="callout"
                color="textMuted"
                style={styles.centered}>
                {EXERCISE.closing}
              </ThemedText>
            </FadeIn>
          ) : null}
          <Button
            testID="exercise-continue"
            label="Continue"
            icon="arrow-forward"
            haptic="confirm"
            disabled={!picked}
            onPress={next}
          />
        </>
      }>
      <FadeIn order={0} style={styles.header}>
        <ThemedText variant="overline" color="primary">
          A QUICK EXERCISE
        </ThemedText>
        <ThemedText variant="title" accessibilityRole="header">
          What do you actually know?
        </ThemedText>
        <ThemedText color="textMuted">{EXERCISE.situation}</ThemedText>
      </FadeIn>

      <FadeIn order={1}>
        <Stage
          accessible
          accessibilityRole="image"
          accessibilityLabel={`A message you sent: ${EXERCISE.sent.text} ${EXERCISE.sent.status}. No reply.`}
          style={styles.stage}>
          <View style={[styles.sent, { backgroundColor: colors.surface }]}>
            <ThemedText variant="body">{EXERCISE.sent.text}</ThemedText>
          </View>
          <ThemedText variant="caption" color="onStageMuted" style={styles.status}>
            {EXERCISE.sent.status}
          </ThemedText>
        </Stage>
      </FadeIn>

      <FadeIn order={2} style={styles.question}>
        <View
          accessibilityRole="radiogroup"
          accessibilityLabel="What do you actually know?"
          style={styles.options}>
          {EXERCISE.options.map((option) => (
            <ThoughtOption
              key={option.id}
              {...option}
              selected={picked === option.id}
              onSelect={() => pick(option.id, option.side)}
            />
          ))}
        </View>
      </FadeIn>
    </OnboardingScreen>
  );
}

const styles = StyleSheet.create({
  header: {
    gap: spacing.xs,
  },
  stage: {
    alignItems: 'flex-end',
    gap: spacing.xs,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.lg,
  },
  sent: {
    borderBottomRightRadius: spacing.xs,
    borderRadius: radius.lg,
    maxWidth: '80%',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm + 2,
  },
  status: {
    textAlign: 'right',
  },
  question: {
    gap: spacing.sm + spacing.xs,
  },
  options: {
    gap: spacing.sm,
  },
  option: {
    borderRadius: radius.lg,
    borderWidth: 1.5,
    gap: spacing.sm,
    padding: spacing.md - 2,
  },
  optionRow: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: spacing.sm + spacing.xs,
  },
  feedback: {
    gap: 2,
    paddingLeft: 22 + spacing.sm + spacing.xs,
  },
  feedbackTitle: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: spacing.xs + 2,
  },
  centered: {
    textAlign: 'center',
  },
  flex: {
    flex: 1,
  },
});

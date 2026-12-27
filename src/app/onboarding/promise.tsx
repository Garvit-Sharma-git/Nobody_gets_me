import { useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { useOnboardingStore } from '@/composition/stores';
import { deleteEverything, onboarding } from '@/composition/use-cases';
import { PRIVACY_NOTICE_VERSION } from '@/domain/privacy/notice';
import { Button } from '@/presentation/components/button';
import { ConfirmButton } from '@/presentation/components/confirm-button';
import { FadeIn } from '@/presentation/components/fade-in';
import { Icon, type IconName } from '@/presentation/components/icon';
import { PressableScale } from '@/presentation/components/pressable-scale';
import { ThemedText } from '@/presentation/components/themed-text';
import { OnboardingScreen } from '@/presentation/features/onboarding/components/onboarding-screen';
import {
  DELETE_PROBLEM,
  SaveProblem,
} from '@/presentation/features/onboarding/components/save-problem';
import { useGoToStep } from '@/presentation/features/onboarding/navigation';
import { useSave } from '@/presentation/features/onboarding/use-save';
import { useTheme } from '@/presentation/hooks/use-theme';
import type { ColorName } from '@/presentation/theme/colors';
import { minTouchTarget, radius, spacing } from '@/presentation/theme/tokens';

/** What a session does, in three steps. */
const DOES: { icon: IconName; tint: ColorName; title: string; line: string }[] = [
  {
    icon: 'chatbubble-outline',
    tint: 'mint',
    title: 'Tell us what happened.',
    line: 'Get everything off your mind, without judgment.',
  },
  {
    icon: 'layers-outline',
    tint: 'lavender',
    title: 'Untangle your thoughts.',
    line: 'Separate what you know from what you’re assuming.',
  },
  {
    icon: 'compass-outline',
    tint: 'peach',
    title: 'Find your next step.',
    line: 'Explore your options. The decision stays yours.',
  },
];

/** And what it isn't, said plainly. */
const DOES_NOT = [
  'It isn’t therapy or professional mental-health treatment.',
  'The AI isn’t a friend or a romantic companion.',
  'It won’t judge your relationships, or claim to know what someone else secretly thinks.',
];

/**
 * What the app does, what it doesn't, and one tap that agrees to the privacy notice: the only
 * step that can't be skipped. Agreeing is a tap on "I agree", never just seeing the screen. The
 * notice link comes first, so it's on screen before anyone taps, even on a small phone. Help lines
 * are in Settings, and appear by themselves whenever crisis words come up.
 *
 * Consent counts only once the account has it: if it can't be saved, the person stays here, with
 * Retry, and nothing is recorded as agreed.
 *
 * Returning people see it again, shorter, when the notice changes or they withdrew consent: they
 * agree again, or delete their data instead.
 */
export default function PromiseScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const goTo = useGoToStep();
  // Someone who finished before only needs to agree to the current notice.
  const returning = useOnboardingStore((state) => state.completedAt !== null);
  const save = useSave();
  const [deleteFailed, setDeleteFailed] = useState(false);

  const notice = (
    <PressableScale
      testID="read-privacy"
      accessibilityRole="link"
      accessibilityLabel="Private by default. Read the privacy notice"
      onPress={() => router.navigate('/privacy-notice')}
      style={styles.notice}>
      <Icon name="lock-closed-outline" size={16} color="primary" />
      <ThemedText variant="caption" color="primary" style={styles.noticeText}>
        Private by default.{' '}
        <ThemedText variant="caption" color="primary" style={styles.link}>
          Read the privacy notice
        </ThemedText>
      </ThemedText>
    </PressableScale>
  );

  return (
    <OnboardingScreen
      step={returning ? null : 'promise'}
      showBack={!returning}
      footer={
        <>
          {save.failed ? (
            <SaveProblem onRetry={save.retry} saving={save.saving} />
          ) : (
            <Button
              testID="promise-accept"
              label={save.saving ? 'Saving…' : 'I agree'}
              haptic="success"
              disabled={save.saving}
              onPress={() =>
                void save.run(
                  () => onboarding.accept(PRIVACY_NOTICE_VERSION),
                  // Returning people are let back in by the route guards.
                  returning ? undefined : () => goTo('preferences'),
                )
              }
            />
          )}
          <ThemedText variant="caption" color="textMuted" style={styles.centered}>
            By tapping I agree, you accept the privacy notice
          </ThemedText>
          {returning ? (
            <>
              <Button
                testID="promise-your-data"
                variant="quiet"
                label="Download my data"
                onPress={() => router.navigate('/your-data')}
              />
              <ConfirmButton
                testID="promise-delete"
                label="Delete my data instead"
                confirmLabel="Tap again to delete everything"
                onConfirm={() => {
                  setDeleteFailed(false);
                  void deleteEverything().then((done) => setDeleteFailed(!done));
                }}
              />
              {deleteFailed ? (
                <View accessibilityRole="alert">
                  <ThemedText
                    testID="delete-problem"
                    variant="caption"
                    color="textMuted"
                    style={styles.centered}>
                    {DELETE_PROBLEM}
                  </ThemedText>
                </View>
              ) : null}
            </>
          ) : null}
        </>
      }>
      {returning ? (
        <FadeIn order={0} style={styles.header}>
          <ThemedText variant="title" accessibilityRole="header">
            Before you continue
          </ThemedText>
          <ThemedText color="textMuted">
            Our privacy notice has changed, or your consent was withdrawn. Please read it and agree
            to keep going.
          </ThemedText>
          {notice}
        </FadeIn>
      ) : (
        <>
          <FadeIn order={0} style={styles.header}>
            <ThemedText variant="title" accessibilityRole="header">
              A space to figure things out.
            </ThemedText>
            <ThemedText color="textMuted">
              You bring the situation. We’ll help you make sense of it.
            </ThemedText>
            {notice}
          </FadeIn>

          <View style={styles.rows}>
            {DOES.map((item, index) => (
              <FadeIn key={item.title} order={index + 1}>
                <View
                  accessible
                  accessibilityLabel={`${item.title} ${item.line}`}
                  style={[styles.row, { backgroundColor: colors.surface }]}>
                  <View style={[styles.icon, { backgroundColor: colors[item.tint] }]}>
                    <Icon name={item.icon} size={20} />
                  </View>
                  <View style={styles.flex}>
                    <ThemedText variant="label">{item.title}</ThemedText>
                    <ThemedText variant="caption" color="textMuted">
                      {item.line}
                    </ThemedText>
                  </View>
                </View>
              </FadeIn>
            ))}
          </View>

          <FadeIn order={4} style={[styles.limits, { borderColor: colors.border }]}>
            <ThemedText variant="overline" color="textMuted" accessibilityRole="header">
              A FEW THINGS WORTH KNOWING
            </ThemedText>
            {DOES_NOT.map((line) => (
              <View key={line} style={styles.limit}>
                <Icon name="remove-outline" size={16} color="textMuted" />
                <ThemedText variant="caption" style={styles.flex}>
                  {line}
                </ThemedText>
              </View>
            ))}
          </FadeIn>
        </>
      )}
    </OnboardingScreen>
  );
}

const styles = StyleSheet.create({
  header: {
    gap: spacing.xs,
  },
  notice: {
    alignItems: 'center',
    alignSelf: 'flex-start',
    flexDirection: 'row',
    gap: spacing.sm,
    minHeight: minTouchTarget,
  },
  noticeText: {
    flexShrink: 1,
  },
  link: {
    textDecorationLine: 'underline',
  },
  rows: {
    gap: spacing.sm,
  },
  row: {
    alignItems: 'center',
    borderRadius: radius.lg,
    flexDirection: 'row',
    gap: spacing.sm + spacing.xs,
    padding: spacing.sm + spacing.xs + 2,
  },
  icon: {
    alignItems: 'center',
    borderRadius: radius.pill,
    height: 40,
    justifyContent: 'center',
    width: 40,
  },
  limits: {
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    gap: spacing.sm,
    padding: spacing.md,
  },
  limit: {
    alignItems: 'flex-start',
    flexDirection: 'row',
    gap: spacing.sm,
  },
  flex: {
    flex: 1,
    gap: 2,
  },
  centered: {
    textAlign: 'center',
  },
});

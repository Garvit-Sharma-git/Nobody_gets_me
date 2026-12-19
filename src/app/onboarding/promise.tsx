import { useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { ConfirmButton } from '@/components/confirm-button';
import { FadeIn } from '@/components/fade-in';
import { Icon, type IconName } from '@/components/icon';
import { PressableScale } from '@/components/pressable-scale';
import { ThemedText } from '@/components/themed-text';
import { OnboardingScreen } from '@/features/onboarding/components/onboarding-screen';
import { useGoToStep } from '@/features/onboarding/navigation';
import { useOnboardingStore } from '@/features/onboarding/store';
import { deleteEverything } from '@/features/privacy/delete-everything';
import { PRIVACY_NOTICE_VERSION } from '@/features/privacy/notice';
import { HelplinePills } from '@/features/safety/helpline-pills';
import { localHelp } from '@/features/safety/helplines';
import { useTheme } from '@/hooks/use-theme';
import type { ColorName } from '@/theme/colors';
import { minTouchTarget, radius, spacing } from '@/theme/tokens';

const NOTS: { icon: IconName; tint: ColorName; title: string; line: string }[] = [
  {
    icon: 'medkit-outline',
    tint: 'peach',
    title: 'Not a therapist',
    line: 'No diagnoses, no treatment',
  },
  {
    icon: 'people-outline',
    tint: 'mint',
    title: 'Not a friend or companion',
    line: 'It helps you think, then you get back to your people',
  },
  {
    icon: 'scale-outline',
    tint: 'lavender',
    title: 'Not a judge',
    line: 'No verdicts on you or anyone else',
  },
];

/**
 * What to expect, then one tap that confirms the person is 18 or older,
 * agrees to the privacy notice, and has seen where to get help in an emergency.
 * The notice and the help lines come first, so they're on screen before anyone taps, even on a
 * small phone.
 */
export default function PromiseScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const goTo = useGoToStep();
  const acceptPromise = useOnboardingStore((state) => state.acceptPromise);
  const blockAsUnderage = useOnboardingStore((state) => state.blockAsUnderage);
  // Someone who finished before only needs to agree to the current notice.
  const returning = useOnboardingStore(
    (state) => state.completedAt !== null && state.adultConfirmedAt !== null,
  );
  const help = localHelp();

  return (
    <OnboardingScreen
      step={returning ? null : 'promise'}
      showBack={!returning}
      footer={
        <>
          <Button
            testID="promise-accept"
            label={returning ? 'I agree' : 'I’m 18 or older'}
            haptic="success"
            onPress={() => {
              acceptPromise(PRIVACY_NOTICE_VERSION);
              // Returning people are let back in by the route guards.
              if (!returning) {
                goTo('preferences');
              }
            }}
          />
          <ThemedText variant="caption" color="textMuted" style={styles.centered}>
            By continuing you agree to the privacy notice
          </ThemedText>
          {returning ? (
            <ConfirmButton
              key="delete"
              testID="promise-delete"
              label="Delete my data instead"
              confirmLabel="Tap again to delete everything"
              onConfirm={deleteEverything}
            />
          ) : (
            // It can't be undone in the app, so it asks twice.
            <ConfirmButton
              key="under-18"
              testID="promise-under-18"
              variant="quiet"
              label="I’m under 18"
              confirmLabel="Tap again if you’re under 18"
              onConfirm={blockAsUnderage}
            />
          )}
        </>
      }>
      <FadeIn order={0} style={styles.header}>
        <ThemedText variant="title" accessibilityRole="header">
          {returning ? 'Before you continue' : 'Here’s the deal'}
        </ThemedText>
        <ThemedText color="textMuted">
          {returning
            ? 'Our privacy notice has changed, or your consent was withdrawn. Please read it and agree to keep going.'
            : 'An AI guide helps you see a situation more clearly. You make every choice.'}
        </ThemedText>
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
      </FadeIn>

      <FadeIn order={1} style={[styles.safety, { backgroundColor: colors.roseSoft }]}>
        <ThemedText variant="label">This isn’t emergency help. {help.emergency}</ThemedText>
        <HelplinePills
          helplines={[
            ...help.crisis.slice(0, 2),
            ...help.abuse.filter((line) => !help.crisis.includes(line)),
          ]}
        />
      </FadeIn>

      <View style={styles.nots}>
        {NOTS.map((item, index) => (
          <FadeIn key={item.title} order={index + 2}>
            <View
              accessible
              accessibilityLabel={`${item.title}. ${item.line}`}
              style={[styles.tile, { backgroundColor: colors.surface }]}>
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
  nots: {
    gap: spacing.sm,
  },
  tile: {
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
  flex: {
    flex: 1,
    gap: 2,
  },
  safety: {
    borderRadius: radius.lg,
    gap: spacing.sm,
    padding: spacing.sm + spacing.xs + 2,
  },
  centered: {
    textAlign: 'center',
  },
});

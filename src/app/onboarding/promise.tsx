import { useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { ConfirmButton } from '@/components/confirm-button';
import { FadeIn } from '@/components/fade-in';
import { Icon, type IconName } from '@/components/icon';
import { ThemedText } from '@/components/themed-text';
import { OnboardingScreen } from '@/features/onboarding/components/onboarding-screen';
import { useGoToStep } from '@/features/onboarding/navigation';
import { useOnboardingStore } from '@/features/onboarding/store';
import { PRIVACY_NOTICE_VERSION } from '@/features/privacy/notice';
import { useCallsStore } from '@/features/calls/store';
import { useReflectionsStore } from '@/features/reflections/store';
import { HelplinePills } from '@/features/safety/helpline-pills';
import { localHelp } from '@/features/safety/helplines';
import { useTheme } from '@/hooks/use-theme';
import { radius, spacing } from '@/theme/tokens';

const NOTS: { icon: IconName; title: string; line: string }[] = [
  { icon: 'medkit-outline', title: 'Not a therapist', line: 'No diagnoses, no treatment' },
  {
    icon: 'people-outline',
    title: 'Not a friend or companion',
    line: 'It helps you think, then you get back to your people',
  },
  { icon: 'scale-outline', title: 'Not a judge', line: 'No verdicts on you or anyone else' },
];

/**
 * Screen two of three: what to expect, then one tap that confirms the person is 18 or older,
 * agrees to the privacy notice, and has seen where to get help in an emergency.
 */
export default function PromiseScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const goTo = useGoToStep();
  const acceptPromise = useOnboardingStore((state) => state.acceptPromise);
  const blockAsUnderage = useOnboardingStore((state) => state.blockAsUnderage);
  const reset = useOnboardingStore((state) => state.reset);
  // Someone who finished before only needs to agree to the current notice.
  const returning = useOnboardingStore(
    (state) => state.completedAt !== null && state.adultConfirmedAt !== null,
  );
  const help = localHelp();

  return (
    <OnboardingScreen
      step="promise"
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
              testID="promise-delete"
              label="Delete my data instead"
              confirmLabel="Tap again to delete everything"
              onConfirm={() => {
                useReflectionsStore.getState().clear();
                useCallsStore.getState().clear();
                reset();
              }}
            />
          ) : (
            <Button
              testID="promise-under-18"
              variant="quiet"
              label="I’m under 18"
              onPress={blockAsUnderage}
            />
          )}
        </>
      }>
      <FadeIn order={0} style={styles.header}>
        <ThemedText variant="title" accessibilityRole="header">
          {returning ? 'Before you continue' : 'What to expect'}
        </ThemedText>
        <ThemedText color="textMuted">
          {returning
            ? 'Our privacy notice has changed, or your consent was withdrawn. Please read it and agree to keep going.'
            : 'It helps you see a situation more clearly. You make every choice.'}
        </ThemedText>
      </FadeIn>

      <View style={styles.nots}>
        {NOTS.map((item, index) => (
          <FadeIn key={item.title} order={index + 1}>
            <View
              accessible
              accessibilityLabel={`${item.title}. ${item.line}`}
              style={[styles.tile, { backgroundColor: colors.surface }]}>
              <View style={[styles.icon, { backgroundColor: colors.primarySoft }]}>
                <Icon name={item.icon} size={20} color="primary" />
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

      <FadeIn order={4}>
        <Button
          testID="read-privacy"
          variant="quiet"
          icon="lock-closed-outline"
          label="Private by default. Read the privacy notice"
          accessibilityLabel="Read the privacy notice"
          onPress={() => router.push('/privacy-notice')}
        />
      </FadeIn>

      <FadeIn order={5} style={[styles.safety, { backgroundColor: colors.roseSoft }]}>
        <ThemedText variant="label">This isn’t emergency help. {help.emergency}</ThemedText>
        <HelplinePills helplines={help.crisis.slice(0, 2)} />
      </FadeIn>
    </OnboardingScreen>
  );
}

const styles = StyleSheet.create({
  header: {
    gap: spacing.xs,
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

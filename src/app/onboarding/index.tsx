import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { FadeIn } from '@/components/fade-in';
import { Icon, type IconName } from '@/components/icon';
import { ThemedText } from '@/components/themed-text';
import { UntangleMark } from '@/components/untangle-mark';
import PreferencesScreen from '@/app/onboarding/preferences';
import PromiseScreen from '@/app/onboarding/promise';
import { OnboardingScreen } from '@/features/onboarding/components/onboarding-screen';
import { useGoToStep } from '@/features/onboarding/navigation';
import { resumeStep } from '@/features/onboarding/steps';
import { useOnboardingStore } from '@/features/onboarding/store';
import { PRIVACY_NOTICE_VERSION } from '@/features/privacy/notice';
import { useTheme } from '@/hooks/use-theme';
import { radius, spacing } from '@/theme/tokens';

const STEPS: { icon: IconName; title: string; line: string }[] = [
  { icon: 'create-outline', title: 'Say what happened', line: 'In your own words' },
  { icon: 'git-compare-outline', title: 'Sort it out', line: 'Feelings, facts and assumptions' },
  { icon: 'footsteps-outline', title: 'Choose your next step', line: 'On a card you can keep' },
];

/**
 * Where onboarding opens: the welcome screen, or the step someone left off at, such as the
 * promise step after a new privacy notice. The step is shown in place rather than redirected
 * to, because the route guards swap this group in during the same render, before a redirect
 * could run. It's decided once, so the screen never changes underneath later steps.
 */
export default function OnboardingStart() {
  const [startAt] = useState(() =>
    resumeStep(useOnboardingStore.getState(), PRIVACY_NOTICE_VERSION),
  );
  if (startAt === 'promise') {
    return <PromiseScreen />;
  }
  if (startAt === 'preferences') {
    return <PreferencesScreen />;
  }
  return <WelcomeScreen />;
}

/** Screen one of three: what the app does, in three steps. */
function WelcomeScreen() {
  const { colors } = useTheme();
  const goTo = useGoToStep();

  return (
    <OnboardingScreen
      step="welcome"
      showBack={false}
      centered
      footer={
        <>
          <Button
            testID="welcome-continue"
            label="Get started"
            icon="arrow-forward"
            haptic="confirm"
            onPress={() => goTo('promise')}
          />
          <ThemedText variant="caption" color="textMuted" style={styles.centered}>
            No sign-up needed
          </ThemedText>
        </>
      }>
      <FadeIn order={0} style={styles.copy}>
        <View style={[styles.mark, { backgroundColor: colors.primary }]}>
          <UntangleMark size={30} />
        </View>
        <ThemedText variant="display" accessibilityRole="header">
          Clarity before you react.
        </ThemedText>
        <ThemedText color="textMuted">
          When a friend or a date leaves you confused, talk it through one calm step at a time.
        </ThemedText>
      </FadeIn>
      <View style={styles.steps}>
        {STEPS.map((step, index) => (
          <FadeIn key={step.title} order={index + 2}>
            <View
              accessible
              accessibilityLabel={`Step ${index + 1}: ${step.title}. ${step.line}`}
              style={[styles.step, { backgroundColor: colors.surface }]}>
              <View style={[styles.icon, { backgroundColor: colors.primarySoft }]}>
                <Icon name={step.icon} size={20} color="primary" />
              </View>
              <View style={styles.flex}>
                <ThemedText variant="label">{step.title}</ThemedText>
                <ThemedText variant="caption" color="textMuted">
                  {step.line}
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
  copy: {
    gap: spacing.sm,
  },
  mark: {
    alignItems: 'center',
    borderRadius: radius.pill,
    height: 56,
    justifyContent: 'center',
    marginBottom: spacing.sm,
    width: 56,
  },
  steps: {
    gap: spacing.sm,
  },
  step: {
    alignItems: 'center',
    borderRadius: radius.lg,
    flexDirection: 'row',
    gap: spacing.sm + spacing.xs,
    padding: spacing.sm + spacing.xs,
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
  centered: {
    textAlign: 'center',
  },
});

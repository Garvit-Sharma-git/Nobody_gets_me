import { useFocusEffect, useNavigation } from 'expo-router';
import { useCallback, useState } from 'react';
import { StyleSheet } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';

import PreferencesScreen from '@/app/onboarding/preferences';
import PromiseScreen from '@/app/onboarding/promise';
import { useOnboardingStore } from '@/composition/stores';
import { resumeStep } from '@/domain/onboarding/steps';
import { PRIVACY_NOTICE_VERSION } from '@/domain/privacy/notice';
import { Button } from '@/presentation/components/button';
import { FadeIn } from '@/presentation/components/fade-in';
import { ThemedText } from '@/presentation/components/themed-text';
import { OnboardingScreen } from '@/presentation/features/onboarding/components/onboarding-screen';
import { UntangleScene } from '@/presentation/features/onboarding/components/untangle-scene';
import { useGoToStep } from '@/presentation/features/onboarding/navigation';
import { useSequence } from '@/presentation/hooks/use-sequence';
import { spacing } from '@/presentation/theme/tokens';

/** Long enough to watch the knot pull straight, short enough not to wait for. */
const UNTANGLE_MS = 1000;

/**
 * Where onboarding opens: the welcome screen, or the step someone left off at, such as the
 * promise step after a new privacy notice. The step is shown in place rather than redirected
 * to, because the route guards swap this group in during the same render, before a redirect
 * could run. It's decided once, so the screen never changes underneath later steps. The one
 * exception is someone who deletes their data from the promise step: they're new again.
 */
export default function OnboardingStart() {
  const [startAt] = useState(() =>
    resumeStep(useOnboardingStore.getState(), PRIVACY_NOTICE_VERSION),
  );
  const finishedBefore = useOnboardingStore((state) => state.completedAt !== null);
  if (startAt === 'promise' && finishedBefore) {
    return <PromiseScreen />;
  }
  if (startAt === 'preferences') {
    return <PreferencesScreen />;
  }
  return <WelcomeScreen />;
}

/**
 * The hook: one short reply, and everything a mind does with it. The button pulls the knot
 * straight and opens the sorting game, which is the one place the idea is taught.
 */
function WelcomeScreen() {
  const goTo = useGoToStep();
  const navigation = useNavigation();
  const reduceMotion = useReducedMotion();
  const [untangled, setUntangled] = useState(false);

  useSequence(untangled, (schedule) =>
    schedule(
      () => {
        if (navigation.isFocused()) {
          goTo('try');
        }
      },
      reduceMotion ? 0 : UNTANGLE_MS,
    ),
  );
  // Arriving here, the first time or coming back, always finds the knot and a working button.
  // Reset on the way in: a reset on the way out is lost while the screen is being hidden.
  useFocusEffect(useCallback(() => setUntangled(false), []));

  // A tap on an already straight thread goes on, so the button can never be a dead end.
  const untangle = () => {
    if (untangled) {
      goTo('try');
    } else {
      setUntangled(true);
    }
  };

  return (
    <OnboardingScreen
      step="welcome"
      showBack={false}
      footer={
        <>
          <Button
            testID="welcome-untangle"
            label="Untangle it"
            haptic="confirm"
            onPress={untangle}
          />
          <ThemedText variant="caption" color="textMuted" style={styles.centered}>
            Takes about a minute
          </ThemedText>
        </>
      }>
      <UntangleScene untangled={untangled} />
      <FadeIn order={1} style={styles.copy}>
        <ThemedText variant="display" accessibilityRole="header">
          {'One text.\nA hundred theories.'}
        </ThemedText>
        <ThemedText color="textMuted">
          For the friendships and dates that leave you confused.
        </ThemedText>
      </FadeIn>
    </OnboardingScreen>
  );
}

const styles = StyleSheet.create({
  copy: {
    gap: spacing.sm,
  },
  centered: {
    textAlign: 'center',
  },
});

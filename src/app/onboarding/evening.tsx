import { useState } from 'react';
import { StyleSheet } from 'react-native';

import { eveningCall } from '@/composition/use-cases';
import { DEFAULT_EVENING_TIME, type EveningTime, eveningLabel } from '@/domain/reminders/evening';
import { Button } from '@/presentation/components/button';
import { FadeIn } from '@/presentation/components/fade-in';
import { ThemedText } from '@/presentation/components/themed-text';
import { EveningTimes } from '@/presentation/features/calls/components/evening-times';
import { OnboardingScreen } from '@/presentation/features/onboarding/components/onboarding-screen';
import { useGoToStep } from '@/presentation/features/onboarding/navigation';
import { spacing } from '@/presentation/theme/tokens';

/**
 * Optional: the evening call. Nothing is scheduled unless the person says yes, and Settings can
 * change the time or turn it off.
 */
export default function EveningScreen() {
  const goTo = useGoToStep();
  const [at, setAt] = useState<EveningTime>(DEFAULT_EVENING_TIME);
  const [busy, setBusy] = useState(false);
  const [blocked, setBlocked] = useState(false);

  const yes = async () => {
    setBusy(true);
    const ok = await eveningCall.turnOn(at);
    setBusy(false);
    setBlocked(!ok);
    if (ok) {
      goTo('ready');
    }
  };

  return (
    <OnboardingScreen
      step="evening"
      footer={
        <>
          <Button
            testID="evening-yes"
            label={`Call me at ${eveningLabel(at)}`}
            icon="call"
            haptic="confirm"
            disabled={busy}
            onPress={() => void yes()}
          />
          <Button
            testID="evening-skip"
            variant="quiet"
            label="Not now"
            onPress={() => goTo('ready')}
          />
        </>
      }>
      <FadeIn order={0} style={styles.header}>
        <ThemedText variant="title" accessibilityRole="header">
          A call in the evening?
        </ThemedText>
        <ThemedText color="textMuted">
          A few minutes to talk over your day. Answer only if you like.
        </ThemedText>
      </FadeIn>
      <FadeIn order={1}>
        <EveningTimes value={at} onChange={setAt} />
      </FadeIn>
      {blocked ? (
        <ThemedText variant="caption" color="textMuted">
          Notifications are off for this app. You can turn them on later, then set this in Settings.
        </ThemedText>
      ) : null}
    </OnboardingScreen>
  );
}

const styles = StyleSheet.create({
  header: {
    gap: spacing.xs,
  },
});

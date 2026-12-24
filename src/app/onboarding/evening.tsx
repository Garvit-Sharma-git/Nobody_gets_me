import { useState } from 'react';
import { Platform, StyleSheet } from 'react-native';

import { eveningCall } from '@/composition/use-cases';
import { DEFAULT_EVENING_TIME, type EveningTime, eveningLabel } from '@/domain/reminders/evening';
import { Button } from '@/presentation/components/button';
import { FadeIn } from '@/presentation/components/fade-in';
import { ThemedText } from '@/presentation/components/themed-text';
import { EveningTimes } from '@/presentation/features/calls/components/evening-times';
import { OnboardingScreen } from '@/presentation/features/onboarding/components/onboarding-screen';
import { useGoToStep } from '@/presentation/features/onboarding/navigation';
import { useTheme } from '@/presentation/hooks/use-theme';
import { radius, spacing } from '@/presentation/theme/tokens';

/**
 * Optional: the evening call. Nothing is scheduled unless the person says yes, and Settings can
 * change the time or turn it off. Where it can't ring, such as in a browser or with
 * notifications off, the screen says so and lets them carry on.
 */
export default function EveningScreen() {
  const goTo = useGoToStep();
  const { colors } = useTheme();
  const [at, setAt] = useState<EveningTime>(DEFAULT_EVENING_TIME);
  const [busy, setBusy] = useState(false);
  const [blocked, setBlocked] = useState(false);

  const yes = async () => {
    setBusy(true);
    let ok = false;
    try {
      ok = await eveningCall.turnOn(at);
    } catch {
      ok = false;
    } finally {
      setBusy(false);
    }
    if (ok) {
      goTo('ready');
    } else {
      setBlocked(true);
    }
  };

  return (
    <OnboardingScreen
      step="evening"
      footer={
        blocked ? (
          <Button
            testID="evening-continue"
            label="Continue"
            icon="arrow-forward"
            haptic="confirm"
            onPress={() => goTo('ready')}
          />
        ) : (
          <>
            <Button
              testID="evening-yes"
              label={busy ? 'Setting it up…' : `Call me at ${eveningLabel(at)}`}
              icon={busy ? undefined : 'call'}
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
        )
      }>
      <FadeIn order={0} style={styles.header}>
        <ThemedText variant="title" accessibilityRole="header">
          A call in the evening?
        </ThemedText>
        <ThemedText color="textMuted">
          A few minutes to talk over your day. Answer only if you like.
        </ThemedText>
      </FadeIn>
      {blocked ? (
        <FadeIn style={[styles.note, { backgroundColor: colors.surface }]}>
          <ThemedText testID="evening-blocked" variant="callout" accessibilityLiveRegion="polite">
            {Platform.OS === 'web'
              ? 'The evening call needs the app on your phone.'
              : 'Notifications are off for this app.'}
          </ThemedText>
          <ThemedText variant="caption" color="textMuted">
            You can turn it on any time in Settings.
          </ThemedText>
        </FadeIn>
      ) : (
        <FadeIn order={1}>
          <EveningTimes value={at} onChange={setAt} />
        </FadeIn>
      )}
    </OnboardingScreen>
  );
}

const styles = StyleSheet.create({
  header: {
    gap: spacing.xs,
  },
  note: {
    borderRadius: radius.lg,
    gap: spacing.xs,
    padding: spacing.md,
  },
});

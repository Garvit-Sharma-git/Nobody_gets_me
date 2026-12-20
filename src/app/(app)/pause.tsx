import { useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { formatDuration } from '@/domain/calls/summary';
import { AppScreen } from '@/presentation/components/app-screen';
import { Button } from '@/presentation/components/button';
import { FadeIn } from '@/presentation/components/fade-in';
import { IconButton } from '@/presentation/components/icon-button';
import { PopIn } from '@/presentation/components/pop-in';
import { ThemedText } from '@/presentation/components/themed-text';
import { BreathingCat } from '@/presentation/features/pause/components/breathing-cat';
import { usePause } from '@/presentation/features/pause/use-pause';
import { spacing } from '@/presentation/theme/tokens';

const CAT_SIZE = 220;

/**
 * A one-minute pause: breathe in as the cat swells, out as it settles, six times. Nothing is
 * saved or counted, and it can be ended at any point.
 */
export default function PauseScreen() {
  const router = useRouter();
  const pause = usePause();
  const breathing = pause.state === 'in' || pause.state === 'out';

  const footer =
    pause.state === 'ready' ? (
      <Button
        testID="pause-start"
        label="Start"
        icon="play"
        haptic="confirm"
        onPress={pause.start}
      />
    ) : breathing ? (
      <Button testID="pause-stop" variant="secondary" label="End early" onPress={pause.stop} />
    ) : (
      <>
        <Button testID="pause-done" label="Done" onPress={() => router.back()} />
        <Button testID="pause-again" variant="quiet" label="Breathe again" onPress={pause.start} />
      </>
    );

  return (
    <AppScreen
      centered
      left={<IconButton icon="close" label="Close" onPress={() => router.back()} />}
      footer={footer}>
      <View style={styles.stage}>
        <BreathingCat size={CAT_SIZE} breath={breathing ? pause.breath : undefined} />

        {pause.state === 'ready' ? (
          <FadeIn order={0} style={styles.words}>
            <ThemedText variant="title" accessibilityRole="header" style={styles.centered}>
              Take a breath
            </ThemedText>
            <ThemedText color="textMuted" style={styles.centered}>
              One minute. In for five, out for five.
            </ThemedText>
          </FadeIn>
        ) : breathing ? (
          <View style={styles.words}>
            <ThemedText
              testID="pause-phase"
              variant="title"
              accessibilityRole="header"
              style={styles.centered}>
              {pause.state === 'in' ? pause.words.in : pause.words.out}
            </ThemedText>
            <ThemedText variant="caption" color="textMuted" style={styles.centered}>
              {formatDuration(pause.secondsLeft)} left
            </ThemedText>
          </View>
        ) : (
          <PopIn style={styles.words}>
            <ThemedText variant="title" accessibilityRole="header" style={styles.centered}>
              That’s a minute.
            </ThemedText>
            <ThemedText color="textMuted" style={styles.centered}>
              Take this calm with you.
            </ThemedText>
          </PopIn>
        )}
      </View>
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  stage: {
    alignItems: 'center',
    gap: spacing.xl,
  },
  words: {
    alignItems: 'center',
    gap: spacing.xs,
  },
  centered: {
    textAlign: 'center',
  },
});

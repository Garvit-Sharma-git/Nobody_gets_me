import { useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { usePreferencesStore } from '@/composition/stores';
import { formatDuration } from '@/domain/calls/summary';
import { AppScreen } from '@/presentation/components/app-screen';
import { Button } from '@/presentation/components/button';
import { FadeIn } from '@/presentation/components/fade-in';
import { IconButton } from '@/presentation/components/icon-button';
import { PopIn } from '@/presentation/components/pop-in';
import { ThemedText } from '@/presentation/components/themed-text';
import { AnimalPicker } from '@/presentation/features/pause/components/animal-picker';
import { BreathingStage } from '@/presentation/features/pause/components/breathing-stage';
import { usePause } from '@/presentation/features/pause/use-pause';
import { spacing } from '@/presentation/theme/tokens';

/**
 * A one-minute pause: pick an animal, then breathe in as it swells and out as it settles, six
 * times, with taps to feel along the way. Only the choice of animal is kept; the pause itself is
 * never saved or counted, and it can be ended at any point.
 */
export default function PauseScreen() {
  const router = useRouter();
  const pause = usePause();
  const { breathing } = pause;
  const animal = usePreferencesStore((state) => state.pauseAnimal);
  const setAnimal = usePreferencesStore((state) => state.setPauseAnimal);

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
        <BreathingStage animal={animal} breath={pause.breath} breathing={breathing} />

        {pause.state === 'ready' ? (
          <FadeIn order={0} style={styles.words}>
            <ThemedText variant="title" accessibilityRole="header" style={styles.centered}>
              Take a breath
            </ThemedText>
            <ThemedText color="textMuted" style={styles.centered}>
              One minute. In for five, out for five.
            </ThemedText>
            <View style={styles.picker}>
              <AnimalPicker value={animal} onChange={setAnimal} />
            </View>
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
    gap: spacing.lg,
  },
  words: {
    alignItems: 'center',
    gap: spacing.xs,
    // The same height at every step, so the animal stays put when the picker makes way.
    minHeight: 136,
  },
  picker: {
    marginTop: spacing.md,
  },
  centered: {
    textAlign: 'center',
  },
});

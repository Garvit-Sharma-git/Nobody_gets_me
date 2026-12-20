import { useRouter } from 'expo-router';

import { usePreferencesStore } from '@/composition/stores';
import { Tile } from '@/presentation/components/tile';
import { BreathingAnimal } from '@/presentation/features/pause/components/breathing-animal';
import { useAmbientLoop } from '@/presentation/hooks/use-ambient-loop';
import { animalColors } from '@/presentation/theme/animal-colors';
import { motion } from '@/presentation/theme/tokens';

/** Home's way into the one-minute pause. The chosen animal sleeps here, breathing softly. */
export function PauseCard() {
  const router = useRouter();
  const animal = usePreferencesStore((state) => state.pauseAnimal);
  const breath = useAmbientLoop(motion.breathe.duration);
  return (
    <Tile
      testID="open-pause"
      title="One-minute pause"
      caption="Breathe slowly."
      hint="Breathe along slowly for a minute"
      background={animalColors[animal].glow}
      art={<BreathingAnimal animal={animal} size={80} breath={breath} />}
      onPress={() => router.push('/pause')}
    />
  );
}

import { StyleSheet, View } from 'react-native';
import Animated, { interpolate, type SharedValue, useAnimatedStyle } from 'react-native-reanimated';

import type { PauseAnimal } from '@/domain/wellbeing/pause-animals';
import { PopIn } from '@/presentation/components/pop-in';
import { BreathingAnimal } from '@/presentation/features/pause/components/breathing-animal';
import { useTheme } from '@/presentation/hooks/use-theme';
import { animalColors } from '@/presentation/theme/animal-colors';
import { radius } from '@/presentation/theme/tokens';

const STAGE = 290;
const ANIMAL = 176;

/** Soft circles that open with the breath, the outer ones travelling furthest. */
const RINGS = [
  { opacity: 0.28, from: 0.66, to: 1 },
  { opacity: 0.42, from: 0.62, to: 0.84 },
  { opacity: 0.7, from: 0.58, to: 0.7 },
];

const MOTES = 10;
const MOTE_SIZE = 7;

function Ring({
  color,
  breath,
  opacity,
  from,
  to,
}: (typeof RINGS)[number] & { color: string; breath: SharedValue<number> }) {
  const style = useAnimatedStyle(() => ({
    transform: [{ scale: interpolate(breath.get(), [0, 1], [from, to]) }],
  }));
  return (
    <Animated.View
      style={[StyleSheet.absoluteFill, styles.ring, { backgroundColor: color, opacity }, style]}
    />
  );
}

/** A speck of air: it drifts in and fades as the animal breathes in, and back out again. */
function Mote({ index, breath }: { index: number; breath: SharedValue<number> }) {
  const { colors } = useTheme();
  const angle = (index / MOTES) * 360 + 18;
  const reach = index % 2 === 0 ? 0.49 : 0.43;
  const style = useAnimatedStyle(() => {
    const value = breath.get();
    return {
      opacity: interpolate(value, [0, 0.12, 0.7, 1], [0, 0.7, 0.5, 0]),
      transform: [
        { rotate: `${angle + value * 24}deg` },
        { translateY: -STAGE * interpolate(value, [0, 1], [reach, 0.26]) },
      ],
    };
  });
  return <Animated.View style={[styles.mote, { backgroundColor: colors.primaryBright }, style]} />;
}

/**
 * The middle of the one-minute pause: the chosen animal, with rings and specks of air that move
 * with its breath. A newly chosen animal hops into place. Decorative.
 */
export function BreathingStage({
  animal,
  breath,
  breathing,
}: {
  animal: PauseAnimal;
  breath: SharedValue<number>;
  breathing: boolean;
}) {
  const { colors } = useTheme();
  const glow = colors[animalColors[animal].glow];
  return (
    <View
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={styles.stage}>
      {RINGS.map((ring) => (
        <Ring key={ring.to} {...ring} color={glow} breath={breath} />
      ))}
      {Array.from({ length: MOTES }, (_, index) => (
        <Mote key={index} index={index} breath={breath} />
      ))}
      <PopIn key={animal}>
        <BreathingAnimal animal={animal} size={ANIMAL} breath={breath} awake={!breathing} />
      </PopIn>
    </View>
  );
}

const styles = StyleSheet.create({
  stage: {
    alignItems: 'center',
    height: STAGE,
    justifyContent: 'center',
    width: STAGE,
  },
  ring: {
    borderRadius: radius.pill,
  },
  mote: {
    borderRadius: radius.pill,
    height: MOTE_SIZE,
    left: (STAGE - MOTE_SIZE) / 2,
    position: 'absolute',
    top: (STAGE - MOTE_SIZE) / 2,
    width: MOTE_SIZE,
  },
});

import { StyleSheet, View } from 'react-native';
import Animated, {
  interpolate,
  type SharedValue,
  useAnimatedStyle,
  useSharedValue,
} from 'react-native-reanimated';
import Svg, { Circle, Ellipse, G, Path, Rect } from 'react-native-svg';

import type { PauseAnimal } from '@/domain/wellbeing/pause-animals';
import { useTheme } from '@/presentation/hooks/use-theme';
import { animalColors, animalNose } from '@/presentation/theme/animal-colors';

const VIEW_BOX = '0 0 120 120';
const OUTLINE = 2.5;

/** What sits behind the body and stretches a little further with each breath: ears, tail, wings. */
function Behind({ animal }: { animal: PauseAnimal }) {
  const { fur, shade, patch } = animalColors[animal];
  const line = { stroke: shade, strokeWidth: OUTLINE, strokeLinejoin: 'round' } as const;
  switch (animal) {
    case 'cat':
      return (
        <>
          <Path
            d="M98 98 C114 96 118 80 108 72"
            stroke={shade}
            strokeWidth={9}
            strokeLinecap="round"
            fill="none"
          />
          <Path d="M28 54 L34 22 Q36 18 40 21 L58 40 Z" fill={fur} {...line} />
          <Path d="M92 54 L86 22 Q84 18 80 21 L62 40 Z" fill={fur} {...line} />
          <Path d="M35 42 L38 28 L48 38 Z M85 42 L82 28 L72 38 Z" fill={patch} />
        </>
      );
    case 'puppy':
      return (
        <Path
          d="M100 94 C112 90 115 78 110 70"
          stroke={patch}
          strokeWidth={9}
          strokeLinecap="round"
          fill="none"
        />
      );
    case 'bunny':
      return (
        <>
          <Circle cx={106} cy={94} r={9} fill={fur} {...line} />
          <G rotation={-9} origin="44, 46">
            <Ellipse cx={44} cy={27} rx={10} ry={23} fill={fur} {...line} />
            <Ellipse cx={44} cy={28} rx={4.5} ry={15} fill={patch} />
          </G>
          <G rotation={9} origin="76, 46">
            <Ellipse cx={76} cy={27} rx={10} ry={23} fill={fur} {...line} />
            <Ellipse cx={76} cy={28} rx={4.5} ry={15} fill={patch} />
          </G>
        </>
      );
    case 'panda':
      return (
        <>
          <Circle cx={31} cy={38} r={13} fill={patch} />
          <Circle cx={89} cy={38} r={13} fill={patch} />
        </>
      );
    case 'fox':
      return (
        <>
          <Path d="M92 102 C112 106 122 88 112 66 C104 72 96 80 94 92 Z" fill={fur} {...line} />
          <Path
            d="M117 82 C118 76 116 71 112 66 C107 70 104 73 101 77 Q109 77 117 82 Z"
            fill={patch}
          />
          <Path d="M22 58 L26 16 Q28 12 32 15 L56 40 Z" fill={fur} {...line} />
          <Path d="M98 58 L94 16 Q92 12 88 15 L64 40 Z" fill={fur} {...line} />
          <Path d="M31 42 L33 25 L46 39 Z M89 42 L87 25 L74 39 Z" fill={patch} />
        </>
      );
    case 'penguin':
      return (
        <>
          <G rotation={24} origin="16, 72">
            <Ellipse cx={14} cy={78} rx={8} ry={19} fill={fur} {...line} />
          </G>
          <G rotation={-24} origin="104, 72">
            <Ellipse cx={106} cy={78} rx={8} ry={19} fill={fur} {...line} />
          </G>
        </>
      );
  }
}

/** Markings on the body, under the face. */
function Markings({ animal }: { animal: PauseAnimal }) {
  const { shade, patch } = animalColors[animal];
  switch (animal) {
    case 'cat':
      return (
        <Path
          d="M54 40 L55 48 M60 38 L60 47 M66 40 L65 48"
          stroke={shade}
          strokeWidth={3}
          strokeLinecap="round"
        />
      );
    case 'puppy':
      return (
        <>
          <Ellipse cx={75} cy={62} rx={13} ry={14} fill={patch} opacity={0.45} />
          <Path
            d="M34 37 C14 36 6 54 11 72 C14 83 27 81 29 68 C30 58 35 50 34 37 Z"
            fill={patch}
            stroke={shade}
            strokeWidth={OUTLINE}
          />
          <Path
            d="M86 37 C106 36 114 54 109 72 C106 83 93 81 91 68 C90 58 85 50 86 37 Z"
            fill={patch}
            stroke={shade}
            strokeWidth={OUTLINE}
          />
        </>
      );
    case 'panda':
      return (
        <>
          <G rotation={24} origin="44, 65">
            <Ellipse cx={44} cy={65} rx={11} ry={14} fill={patch} />
          </G>
          <G rotation={-24} origin="76, 65">
            <Ellipse cx={76} cy={65} rx={11} ry={14} fill={patch} />
          </G>
        </>
      );
    case 'fox':
      return (
        <Path
          d="M17 74 C30 68 46 70 60 80 C74 70 90 68 103 74 C104 96 92 106 70 106 L50 106 C28 106 16 96 17 74 Z"
          fill={patch}
        />
      );
    case 'penguin':
      return (
        <Path
          d="M60 56 C50 44 26 50 27 72 C28 94 42 105 60 105 C78 105 92 94 93 72 C94 50 70 44 60 56 Z"
          fill={patch}
        />
      );
    case 'bunny':
      return null;
  }
}

function Face({ animal, awake }: { animal: PauseAnimal; awake: boolean }) {
  const { colors } = useTheme();
  // Light on the panda's dark patches, dark on everyone else.
  const eye = animal === 'panda' ? colors.surface : colors.text;
  const pinkNose = animal === 'cat' || animal === 'bunny';
  return (
    <>
      {awake ? (
        <>
          <Circle cx={45} cy={65} r={5} fill={eye} />
          <Circle cx={75} cy={65} r={5} fill={eye} />
          {animal === 'panda' ? (
            <>
              <Circle cx={45} cy={65} r={3.8} fill={colors.text} />
              <Circle cx={75} cy={65} r={3.8} fill={colors.text} />
            </>
          ) : null}
          <Circle cx={46.5} cy={63.5} r={1.6} fill={colors.surface} />
          <Circle cx={76.5} cy={63.5} r={1.6} fill={colors.surface} />
        </>
      ) : (
        <Path
          d="M38 64 Q45 71 52 64 M68 64 Q75 71 82 64"
          stroke={eye}
          strokeWidth={3.2}
          strokeLinecap="round"
          fill="none"
        />
      )}
      <Ellipse cx={34} cy={79} rx={6.5} ry={4.2} fill={colors.rose} />
      <Ellipse cx={86} cy={79} rx={6.5} ry={4.2} fill={colors.rose} />
      {animal === 'penguin' ? (
        <Path
          d="M52 73 Q60 67 68 73 Q62 82 60 82 Q58 82 52 73 Z"
          fill={animalNose.beak}
          stroke={animalNose.beakShade}
          strokeWidth={1.5}
          strokeLinejoin="round"
        />
      ) : (
        <>
          {pinkNose ? (
            <Path d="M56 72 Q60 70 64 72 L60 76 Z" fill={animalNose.pink} />
          ) : (
            <Ellipse cx={60} cy={74} rx={5} ry={3.6} fill={animalNose.dark} />
          )}
          <Path
            d="M60 76 Q57 82 53 80 M60 76 Q63 82 67 80"
            stroke={colors.textMuted}
            strokeWidth={2}
            strokeLinecap="round"
            fill="none"
          />
        </>
      )}
    </>
  );
}

function Paws({ animal }: { animal: PauseAnimal }) {
  const { fur, shade, patch } = animalColors[animal];
  const fill = animal === 'penguin' ? animalNose.beak : animal === 'panda' ? patch : fur;
  const stroke = animal === 'penguin' ? animalNose.beakShade : animal === 'panda' ? patch : shade;
  return (
    <>
      {[46, 74].map((x) => (
        <Ellipse
          key={x}
          cx={x}
          cy={106}
          rx={10}
          ry={6}
          fill={fill}
          stroke={stroke}
          strokeWidth={OUTLINE}
        />
      ))}
    </>
  );
}

/**
 * A round little animal that breathes: it swells as `breath` goes to 1 and settles as it goes
 * back to 0, its ears or wings stretching a touch further. Without `breath` it sits still. It's
 * decoration, never named and never speaking, so it hides from screen readers.
 */
export function BreathingAnimal({
  animal,
  size,
  breath,
  awake = false,
}: {
  animal: PauseAnimal;
  size: number;
  breath?: SharedValue<number>;
  /** Eyes open, before and after the pause. They close to breathe. */
  awake?: boolean;
}) {
  const still = useSharedValue(0);
  const value = breath ?? still;
  const { fur, shade } = animalColors[animal];

  const bodyStyle = useAnimatedStyle(() => ({
    transform: [
      { scaleX: interpolate(value.get(), [0, 1], [1, 1.1]) },
      { scaleY: interpolate(value.get(), [0, 1], [1, 1.15]) },
    ],
  }));
  const behindStyle = useAnimatedStyle(() => ({
    transform: [
      { scaleX: interpolate(value.get(), [0, 1], [1, 1.04]) },
      { scaleY: interpolate(value.get(), [0, 1], [1, 1.06]) },
    ],
  }));

  return (
    <View
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{ height: size, width: size }}>
      <Animated.View style={[styles.grounded, bodyStyle]}>
        <Animated.View style={[StyleSheet.absoluteFill, styles.grounded, behindStyle]}>
          <Svg width={size} height={size} viewBox={VIEW_BOX}>
            <Behind animal={animal} />
          </Svg>
        </Animated.View>
        <Svg width={size} height={size} viewBox={VIEW_BOX}>
          <Rect
            x={14}
            y={34}
            width={92}
            height={74}
            rx={36}
            fill={fur}
            stroke={shade}
            strokeWidth={OUTLINE}
          />
          <Markings animal={animal} />
          <Face animal={animal} awake={awake} />
          <Paws animal={animal} />
        </Svg>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  // It grows from where it sits, not from its middle.
  grounded: {
    transformOrigin: 'bottom',
  },
});

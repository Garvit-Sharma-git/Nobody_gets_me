import { useEffect, useId } from 'react';
import { View } from 'react-native';
import Animated, {
  cancelAnimation,
  Easing,
  type SharedValue,
  useAnimatedProps,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Circle, Defs, Ellipse, G, Path, RadialGradient, Stop } from 'react-native-svg';

import { useTheme } from '@/presentation/hooks/use-theme';

const AnimatedEllipse = Animated.createAnimatedComponent(Ellipse);
const AnimatedG = Animated.createAnimatedComponent(G);

/** The bumps of the brain's outline, as puffy circles that overlap into one soft shape. */
const LOBES: [number, number, number][] = [
  [34, 46, 20],
  [52, 34, 20],
  [74, 32, 20],
  [92, 44, 18],
  [98, 62, 16],
  [80, 72, 20],
  [56, 74, 22],
  [32, 66, 20],
  [22, 56, 14],
];

/** A few folds around the edges, leaving the middle for the face. */
const FOLDS = [
  'M24 56 Q30 49 38 52',
  'M44 28 Q50 34 46 41',
  'M63 24 Q69 30 77 25',
  'M88 34 Q85 40 90 45',
  'M94 58 Q100 62 102 68',
  'M30 74 Q36 78 44 76',
];

const EYE = { left: 50, right: 72, y: 56, rx: 4.6, ry: 5.4 };

/**
 * A cute, soft cartoon brain, drawn for the app. It breathes and blinks while `moving`, and
 * screws its eyes shut while `hit` (0 to 1) is up, as when a thought bumps into it. Decoration
 * only; the scene around it carries the label.
 */
export function BrainArt({
  size,
  hit,
  moving,
}: {
  size: number;
  hit: SharedValue<number>;
  moving: boolean;
}) {
  const { colors } = useTheme();
  const reduceMotion = useReducedMotion();
  const id = `brain${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  const blink = useSharedValue(0);

  // A blink every few seconds, while the scene is in view.
  useEffect(() => {
    if (!moving || reduceMotion) {
      cancelAnimation(blink);
      blink.set(0);
      return;
    }
    blink.set(
      withRepeat(
        withSequence(
          withDelay(3200, withTiming(1, { duration: 70 })),
          withTiming(0, { duration: 110, easing: Easing.out(Easing.quad) }),
        ),
        -1,
      ),
    );
    return () => cancelAnimation(blink);
  }, [blink, moving, reduceMotion]);

  // Open eyes close for a blink, and give way to squeezed ones when a thought lands.
  const openEyes = useAnimatedProps(() => ({ opacity: 1 - Math.min(1, hit.get() * 2) }));
  const squeezed = useAnimatedProps(() => ({ opacity: Math.min(1, hit.get() * 2) }));
  const eyeLid = useAnimatedProps(() => ({ ry: EYE.ry * (1 - blink.get() * 0.9) }));
  const eyeLidRight = useAnimatedProps(() => ({ ry: EYE.ry * (1 - blink.get() * 0.9) }));

  return (
    <View
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{ height: size, width: size }}>
      <Svg width={size} height={size} viewBox="0 0 120 112">
        <Defs>
          {/* Each lobe is lighter where the light catches it and deeper at its edge. */}
          <RadialGradient id={`${id}lobe`} cx="38%" cy="32%" r="70%">
            <Stop offset="0" stopColor={colors.brainLight} />
            <Stop offset="0.6" stopColor={colors.brain} />
            <Stop offset="1" stopColor={colors.brainShade} />
          </RadialGradient>
        </Defs>

        {/* The stem and the small back part, behind the rest. */}
        <Path d="M76 88 Q78 101 86 106 Q92 102 90 90 Z" fill={colors.brainFold} />
        <Ellipse cx={84} cy={86} rx={18} ry={11} fill={colors.brainShade} />

        {/* A deeper shade along the bottom, then the puffy lobes. */}
        {LOBES.map(([cx, cy, r]) => (
          <Circle key={`shade${cx}`} cx={cx} cy={cy + 4} r={r} fill={colors.brainShade} />
        ))}
        {LOBES.map(([cx, cy, r]) => (
          <Circle key={`lobe${cx}`} cx={cx} cy={cy} r={r} fill={`url(#${id}lobe)`} />
        ))}
        {FOLDS.map((d) => (
          <Path
            key={d}
            d={d}
            stroke={colors.brainFold}
            strokeOpacity={0.75}
            strokeWidth={2.8}
            strokeLinecap="round"
            fill="none"
          />
        ))}
        {/* Shine on the upper lobes. */}
        <Path
          d="M44 22 Q50 18 56 20 M20 48 Q19 42 24 38 M76 19 Q81 17 86 20"
          stroke={colors.surface}
          strokeOpacity={0.7}
          strokeWidth={3.4}
          strokeLinecap="round"
          fill="none"
        />

        {/* The face: rosy cheeks, then the eyes and a small smile. */}
        <Ellipse cx={42} cy={66} rx={6} ry={3.6} fill={colors.brainFold} fillOpacity={0.35} />
        <Ellipse cx={80} cy={66} rx={6} ry={3.6} fill={colors.brainFold} fillOpacity={0.35} />
        <AnimatedG animatedProps={openEyes}>
          <AnimatedEllipse
            animatedProps={eyeLid}
            cx={EYE.left}
            cy={EYE.y}
            rx={EYE.rx}
            fill={colors.text}
          />
          <AnimatedEllipse
            animatedProps={eyeLidRight}
            cx={EYE.right}
            cy={EYE.y}
            rx={EYE.rx}
            fill={colors.text}
          />
          <Circle cx={EYE.left + 1.6} cy={EYE.y - 2} r={1.5} fill={colors.surface} />
          <Circle cx={EYE.right + 1.6} cy={EYE.y - 2} r={1.5} fill={colors.surface} />
          <Path
            d="M56 64 Q61 69 66 64"
            stroke={colors.text}
            strokeWidth={2.4}
            strokeLinecap="round"
            fill="none"
          />
        </AnimatedG>
        <AnimatedG animatedProps={squeezed}>
          <Path
            d="M46 52 L52 56 L46 60 M76 52 L70 56 L76 60"
            stroke={colors.text}
            strokeWidth={2.6}
            strokeLinecap="round"
            strokeLinejoin="round"
            fill="none"
          />
          <Path
            d="M56 66 Q58.5 63.5 61 66 Q63.5 68.5 66 66"
            stroke={colors.text}
            strokeWidth={2.4}
            strokeLinecap="round"
            fill="none"
          />
        </AnimatedG>
      </Svg>
    </View>
  );
}

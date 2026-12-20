import { useEffect, type ReactNode } from 'react';
import { StyleSheet, View, type ViewStyle } from 'react-native';
import Animated, {
  Easing,
  useAnimatedProps,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';

import { FadeIn } from '@/presentation/components/fade-in';
import { Icon } from '@/presentation/components/icon';
import { ThemedText } from '@/presentation/components/themed-text';
import { Stage, useStageHeight } from '@/presentation/features/onboarding/components/stage';
import { THOUGHTS, UNTANGLED } from '@/presentation/features/onboarding/content';
import { useTheme } from '@/presentation/hooks/use-theme';
import { motion, radius, spacing } from '@/presentation/theme/tokens';

const AnimatedPath = Animated.createAnimatedComponent(Path);

/**
 * One thread, drawn twice with the same number of points: knotted, and pulled straight.
 * The first pair is where it starts; every six numbers after that are one curve.
 */
const KNOTTED = [
  -10, 70, 70, 20, 300, 40, 250, 110, 200, 180, 40, 70, 50, 150, 60, 240, 290, 130, 270, 210, 250,
  280, 60, 190, 110, 130, 160, 70, 300, 240, 330, 170,
];
const STRAIGHT = [
  -10, 152, 24, 152, 46, 152, 58, 152, 80, 152, 104, 152, 126, 152, 148, 152, 172, 152, 194, 152,
  216, 152, 240, 152, 262, 152, 284, 152, 308, 152, 330, 152,
];

const APPEAR_AFTER = 700;
const BETWEEN_THOUGHTS = 380;
const SETTLE = { duration: 260, easing: Easing.out(Easing.cubic) };

function Thread({ straight }: { straight: boolean }) {
  const { colors } = useTheme();
  const reduceMotion = useReducedMotion();
  const pulled = useSharedValue(straight ? 1 : 0);

  useEffect(() => {
    const target = straight ? 1 : 0;
    pulled.set(
      reduceMotion
        ? target
        : withTiming(target, { duration: 700, easing: Easing.bezier(0.77, 0, 0.175, 1) }),
    );
  }, [pulled, reduceMotion, straight]);

  const animatedProps = useAnimatedProps(() => {
    const t = pulled.get();
    let d = '';
    for (let index = 0; index < KNOTTED.length; index += 2) {
      const x = KNOTTED[index] + (STRAIGHT[index] - KNOTTED[index]) * t;
      const y = KNOTTED[index + 1] + (STRAIGHT[index + 1] - KNOTTED[index + 1]) * t;
      const command = index === 0 ? 'M' : (index - 2) % 6 === 0 ? 'C' : '';
      d += `${command}${x.toFixed(1)} ${y.toFixed(1)} `;
    }
    return { d };
  });

  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <Svg width="100%" height="100%" viewBox="0 0 320 300" preserveAspectRatio="none">
        <AnimatedPath
          animatedProps={animatedProps}
          fill="none"
          stroke={colors.peach}
          strokeOpacity={0.6}
          strokeWidth={2.5}
          strokeLinecap="round"
        />
      </Svg>
    </View>
  );
}

/** A worry that surfaces, then is drawn back toward the thread and fades once it's untangled. */
function Thought({
  appearAfter,
  leaveAfter = 0,
  rotate = 0,
  drift = 0,
  gone,
  style,
  children,
}: {
  appearAfter: number;
  leaveAfter?: number;
  rotate?: number;
  /** How far it moves toward the thread as it leaves. */
  drift?: number;
  gone: boolean;
  style: ViewStyle;
  children: ReactNode;
}) {
  const reduceMotion = useReducedMotion();
  const shown = useSharedValue(reduceMotion ? 1 : 0);
  const left = useSharedValue(gone ? 1 : 0);

  useEffect(() => {
    if (reduceMotion) {
      shown.set(1);
      return;
    }
    shown.set(withDelay(appearAfter, withSpring(1, motion.spring)));
  }, [appearAfter, reduceMotion, shown]);

  useEffect(() => {
    left.set(withDelay(gone && !reduceMotion ? leaveAfter : 0, withTiming(gone ? 1 : 0, SETTLE)));
  }, [gone, leaveAfter, left, reduceMotion]);

  const animatedStyle = useAnimatedStyle(() => {
    const enter = shown.get();
    const exit = left.get();
    const opacity = Math.min(1, enter * 1.5) * (1 - exit);
    if (reduceMotion) {
      return { opacity, transform: [{ rotate: `${rotate}deg` }] };
    }
    return {
      opacity,
      transform: [
        { translateY: (1 - enter) * 16 + exit * drift },
        { rotate: `${rotate * (1 - exit)}deg` },
        { scale: 0.86 + enter * 0.14 - exit * 0.1 },
      ],
    };
  });

  return <Animated.View style={[styles.thought, style, animatedStyle]}>{children}</Animated.View>;
}

/**
 * The opening scene: a one-letter reply, the worries that crowd in around it, and the thread
 * between them in a knot. Once untangled, the thread pulls straight and only two things are
 * left: what you know, and what you're guessing.
 */
export function UntangleScene({ untangled }: { untangled: boolean }) {
  const { colors } = useTheme();
  const height = useStageHeight();

  return (
    <Stage
      testID="untangle-scene"
      accessible
      accessibilityRole="image"
      accessibilityLabel={
        untangled
          ? UNTANGLED.label
          : `Someone replied “k.” Worries crowd in: ${THOUGHTS.map(({ text }) => text).join(' ')}`
      }
      style={{ height }}>
      <Thread straight={untangled} />

      <Thought appearAfter={150} gone={untangled} style={styles.reply}>
        <View style={[styles.avatar, { backgroundColor: colors.stageGlow }]}>
          <Icon name="person" size={16} color="onStage" />
        </View>
        <View style={[styles.bubble, { backgroundColor: colors.surface }]}>
          <ThemedText variant="heading" maxFontSizeMultiplier={1.3}>
            k.
          </ThemedText>
        </View>
      </Thought>

      {THOUGHTS.map((thought, index) => (
        <Thought
          key={thought.text}
          appearAfter={APPEAR_AFTER + index * BETWEEN_THOUGHTS}
          leaveAfter={index * 50}
          rotate={thought.rotate}
          drift={(2 - index) * 24}
          gone={untangled}
          style={{ ...styles.worry, ...thought.at, backgroundColor: colors[thought.tint] }}>
          <ThemedText variant="label" maxFontSizeMultiplier={1.15}>
            {thought.text}
          </ThemedText>
        </Thought>
      ))}

      {untangled ? (
        <>
          <FadeIn order={5} style={[styles.half, styles.top]}>
            <ThemedText variant="overline" color="onStageMuted" maxFontSizeMultiplier={1.3}>
              WHAT YOU KNOW
            </ThemedText>
            <ThemedText variant="title" color="onStage" maxFontSizeMultiplier={1.2}>
              {UNTANGLED.known}
            </ThemedText>
          </FadeIn>
          <FadeIn order={9} style={[styles.half, styles.bottom]}>
            <ThemedText variant="overline" color="onStageMuted" maxFontSizeMultiplier={1.3}>
              WHAT YOU’RE GUESSING
            </ThemedText>
            <ThemedText variant="title" color="peach" maxFontSizeMultiplier={1.2}>
              {UNTANGLED.guessed}
            </ThemedText>
          </FadeIn>
        </>
      ) : null}
    </Stage>
  );
}

const styles = StyleSheet.create({
  reply: {
    alignItems: 'flex-end',
    flexDirection: 'row',
    gap: spacing.sm,
    left: spacing.lg,
    top: spacing.lg,
  },
  avatar: {
    alignItems: 'center',
    borderRadius: radius.pill,
    height: 32,
    justifyContent: 'center',
    width: 32,
  },
  bubble: {
    borderBottomLeftRadius: spacing.xs,
    borderRadius: radius.lg,
    paddingHorizontal: spacing.md + spacing.xs,
    paddingVertical: spacing.sm + 2,
  },
  thought: {
    position: 'absolute',
  },
  worry: {
    borderRadius: radius.lg,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  half: {
    gap: spacing.xs,
    left: spacing.lg,
    position: 'absolute',
    right: spacing.lg,
  },
  top: {
    bottom: '50%',
    paddingBottom: spacing.lg,
  },
  bottom: {
    paddingTop: spacing.lg,
    top: '51%',
  },
});

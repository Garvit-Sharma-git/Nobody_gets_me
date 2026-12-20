import { useEffect } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Animated, {
  interpolate,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import type { LineSide } from '@/domain/clarity/types';
import { Icon } from '@/presentation/components/icon';
import { ThemedText } from '@/presentation/components/themed-text';
import { SIDE_LABEL, SORT_LINES } from '@/presentation/features/onboarding/content';
import { useTheme } from '@/presentation/hooks/use-theme';
import type { ColorName } from '@/presentation/theme/colors';
import { motion, radius, spacing } from '@/presentation/theme/tokens';

/** How far, or how fast, a swipe has to go to count as a choice. */
const SWIPE_DISTANCE = 64;
const SWIPE_VELOCITY = 450;
const FLY_OFF = { ...motion.spring, duration: 520 };

function SortCard({
  testID,
  text,
  tint,
  depth,
  placed,
  onPlace,
}: {
  testID: string;
  text: string;
  tint: ColorName;
  /** 0 is the card on top. */
  depth: number;
  placed: LineSide | null;
  onPlace: (side: LineSide) => void;
}) {
  const { colors } = useTheme();
  const { width, height } = useWindowDimensions();
  const reduceMotion = useReducedMotion();
  const x = useSharedValue(0);
  const back = useSharedValue(depth);
  const gone = useSharedValue(placed ? 1 : 0);
  const active = depth === 0 && placed === null;

  // Placing a card, by swipe or by button, carries it off from wherever it is now.
  useEffect(() => {
    if (placed) {
      gone.set(withTiming(1, { duration: 260 }));
      if (!reduceMotion) {
        x.set(withSpring(placed === 'known' ? width : -width, FLY_OFF));
      }
    }
  }, [gone, placed, reduceMotion, width, x]);

  useEffect(() => {
    back.set(reduceMotion ? depth : withSpring(depth, motion.spring));
  }, [back, depth, reduceMotion]);

  const pan = usePanGesture({
    testID,
    enabled: active,
    // Vertical drags still scroll the page.
    activeOffsetX: [-12, 12],
    failOffsetY: [-16, 16],
    onUpdate: (event) => {
      'worklet';
      x.set(event.translationX);
    },
    onDeactivate: (event) => {
      'worklet';
      const far = Math.abs(event.translationX) > SWIPE_DISTANCE;
      const fast = Math.abs(event.velocityX) > SWIPE_VELOCITY;
      const outward = event.velocityX * event.translationX > 0;
      // A flick back toward the middle is a change of mind, however far the card had gone.
      if (event.canceled || !(fast ? outward : far)) {
        x.set(withSpring(0, motion.spring));
        return;
      }
      const side = event.translationX > 0 ? 'known' : 'assumed';
      if (!reduceMotion) {
        // Carry on at the speed of the swipe, without waiting for React.
        const to = side === 'known' ? width : -width;
        x.set(withSpring(to, { ...FLY_OFF, velocity: event.velocityX }));
      }
      scheduleOnRN(onPlace, side);
    },
  });

  const cardStyle = useAnimatedStyle(() => {
    const behind = Math.max(0, back.get());
    return {
      opacity: (1 - gone.get()) * interpolate(behind, [0, 2, 3], [1, 1, 0], 'clamp'),
      transform: [
        { translateX: x.get() },
        { translateY: behind * 20 },
        { rotate: `${reduceMotion ? 0 : x.get() / 22}deg` },
        { scale: 1 - behind * 0.07 },
      ],
    };
  });
  const knownTag = useAnimatedStyle(() => ({
    opacity: interpolate(x.get(), [16, SWIPE_DISTANCE], [0, 1], 'clamp'),
  }));
  const assumedTag = useAnimatedStyle(() => ({
    opacity: interpolate(x.get(), [-SWIPE_DISTANCE, -16], [1, 0], 'clamp'),
  }));

  return (
    <GestureDetector gesture={pan}>
      <Animated.View
        pointerEvents={active ? 'auto' : 'none'}
        accessible={active}
        accessibilityElementsHidden={!active}
        importantForAccessibility={active ? 'yes' : 'no-hide-descendants'}
        style={[
          styles.card,
          { backgroundColor: colors[tint], zIndex: placed ? 10 : 5 - depth },
          cardStyle,
        ]}>
        <View style={styles.middle}>
          <ThemedText
            variant={width < 360 || height < 700 ? 'title' : 'display'}
            maxFontSizeMultiplier={1.15}
            style={styles.text}>
            {text}
          </ThemedText>
        </View>
        <View
          style={styles.tags}
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants">
          <View style={styles.tag}>
            <Animated.View
              style={[
                StyleSheet.absoluteFill,
                styles.pill,
                { backgroundColor: colors.peach },
                assumedTag,
              ]}
            />
            <Icon name="arrow-back" size={14} />
            <ThemedText variant="caption" maxFontSizeMultiplier={1.15}>
              {SIDE_LABEL.assumed}
            </ThemedText>
          </View>
          <View style={styles.tag}>
            <Animated.View
              style={[
                StyleSheet.absoluteFill,
                styles.pill,
                { backgroundColor: colors.peach },
                knownTag,
              ]}
            />
            <ThemedText variant="caption" maxFontSizeMultiplier={1.15}>
              {SIDE_LABEL.known}
            </ThemedText>
            <Icon name="arrow-forward" size={14} />
          </View>
        </View>
      </Animated.View>
    </GestureDetector>
  );
}

/** A small deck to swipe or tap through: right for "I know this", left for "I'm guessing". */
export function SortDeck({
  placed,
  onPlace,
}: {
  placed: LineSide[];
  onPlace: (side: LineSide) => void;
}) {
  return (
    <View style={styles.deck}>
      {SORT_LINES.map((line, index) => (
        <SortCard
          key={line.id}
          testID={`sort-${line.id}`}
          text={line.text}
          tint={line.tint}
          depth={Math.max(0, index - placed.length)}
          placed={placed[index] ?? null}
          onPlace={onPlace}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  deck: {
    flex: 1,
  },
  card: {
    borderRadius: spacing.lg,
    bottom: spacing.xxl + spacing.sm,
    justifyContent: 'space-between',
    left: spacing.lg,
    padding: spacing.md,
    position: 'absolute',
    right: spacing.lg,
    top: spacing.lg,
  },
  middle: {
    flex: 1,
    justifyContent: 'center',
  },
  text: {
    textAlign: 'center',
  },
  tags: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  pill: {
    borderRadius: radius.pill,
  },
  tag: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: spacing.xs,
    paddingHorizontal: spacing.sm + spacing.xs,
    paddingVertical: spacing.xs + 2,
  },
});

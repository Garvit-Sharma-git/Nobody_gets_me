import { useEffect } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Animated, {
  interpolate,
  type SharedValue,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import type { LineSide } from '@/domain/clarity/types';
import { Icon } from '@/presentation/components/icon';
import { PopIn } from '@/presentation/components/pop-in';
import { PressableScale } from '@/presentation/components/pressable-scale';
import { ThemedText } from '@/presentation/components/themed-text';
import { SIDE_LABEL, SORT_LINES, sortedChips } from '@/presentation/features/onboarding/content';
import { SIDE_ICON } from '@/presentation/features/reflect/icons';
import { useTheme } from '@/presentation/hooks/use-theme';
import type { ColorName } from '@/presentation/theme/colors';
import { minTouchTarget, motion, radius, spacing } from '@/presentation/theme/tokens';

/** How far, or how fast, a swipe has to go to count as a choice. */
const SWIPE_DISTANCE = 64;
const SWIPE_VELOCITY = 450;
const FLY_OFF = { ...motion.spring, duration: 520 };
/** How far the first card leans each way, once, to show that it moves. */
const NUDGE = 30;

function SortCard({
  testID,
  text,
  count,
  tint,
  depth,
  placed,
  drag,
  hint,
  onPlace,
}: {
  testID: string;
  text: string;
  /** Which thought this is, such as "1 OF 3". */
  count: string;
  tint: ColorName;
  /** 0 is the card on top. */
  depth: number;
  placed: LineSide | null;
  /** How far the top card is from the middle, so the pile it's heading for can light up. */
  drag: SharedValue<number>;
  /** Lean each way once, to show the card can be dragged. */
  hint: boolean;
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

  useEffect(() => {
    if (!hint || reduceMotion) {
      return;
    }
    const lean = (to: number) => withTiming(to, { duration: 420 });
    const settle = withSpring(0, motion.spring);
    x.set(withDelay(900, withSequence(lean(NUDGE), lean(-NUDGE), settle)));
    drag.set(withDelay(900, withSequence(lean(NUDGE), lean(-NUDGE), settle)));
  }, [drag, hint, reduceMotion, x]);

  const pan = usePanGesture({
    testID,
    enabled: active,
    // Vertical drags still scroll the page.
    activeOffsetX: [-12, 12],
    failOffsetY: [-16, 16],
    onUpdate: (event) => {
      'worklet';
      x.set(event.translationX);
      drag.set(event.translationX);
    },
    onDeactivate: (event) => {
      'worklet';
      const far = Math.abs(event.translationX) > SWIPE_DISTANCE;
      const fast = Math.abs(event.velocityX) > SWIPE_VELOCITY;
      const outward = event.velocityX * event.translationX > 0;
      // A flick back toward the middle is a change of mind, however far the card had gone.
      drag.set(withSpring(0, motion.spring));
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
        { translateY: behind * 8 },
        { rotate: `${reduceMotion ? 0 : x.get() / 22}deg` },
        { scale: 1 - behind * 0.07 },
      ],
    };
  });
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
        <ThemedText variant="overline" color="textMuted" style={styles.text}>
          {count}
        </ThemedText>
        <View style={styles.middle}>
          <ThemedText
            variant={width < 360 || height < 700 ? 'title' : 'display'}
            maxFontSizeMultiplier={1.15}
            style={styles.text}>
            {text}
          </ThemedText>
        </View>
      </Animated.View>
    </GestureDetector>
  );
}

/**
 * One of the two piles under the deck. It says what it's for, lights up as a card heads its way,
 * and keeps what's been put on it in view, so nothing vanishes. Tapping it sorts the top card.
 */
function Pile({
  side,
  kept,
  finished,
  drag,
  onPress,
}: {
  side: LineSide;
  kept: string[];
  /** Every thought is sorted, so the pile grows and shows each one as a chip. */
  finished: boolean;
  drag: SharedValue<number>;
  onPress: () => void;
}) {
  const { colors } = useTheme();
  const glow = useAnimatedStyle(() => ({
    opacity:
      side === 'known'
        ? interpolate(drag.get(), [8, SWIPE_DISTANCE], [0, 1], 'clamp')
        : interpolate(drag.get(), [-SWIPE_DISTANCE, -8], [1, 0], 'clamp'),
  }));
  return (
    <PressableScale
      testID={`try-${side}`}
      accessibilityRole={finished ? 'text' : 'button'}
      accessibilityLabel={[SIDE_LABEL[side], ...(finished ? kept : [])].join('. ')}
      accessibilityHint={finished ? undefined : 'Puts this thought here'}
      disabled={finished}
      onPress={onPress}
      style={[styles.pile, finished && styles.pileFinished, { backgroundColor: colors.surface }]}>
      <Animated.View
        pointerEvents="none"
        style={[StyleSheet.absoluteFill, styles.pileGlow, { backgroundColor: colors.peach }, glow]}
      />
      <View style={styles.pileLabel}>
        <Icon name={SIDE_ICON[side]} size={18} />
        <ThemedText variant="label" maxFontSizeMultiplier={1.3} style={styles.flex}>
          {SIDE_LABEL[side]}
        </ThemedText>
      </View>
      {kept.map((chip, index) =>
        finished ? (
          <PopIn key={chip} delay={index * 110}>
            <View
              style={[
                styles.chip,
                { backgroundColor: side === 'known' ? colors.primarySoft : colors.peach },
              ]}>
              <ThemedText variant="label" maxFontSizeMultiplier={1.3}>
                {chip}
              </ThemedText>
            </View>
          </PopIn>
        ) : (
          <ThemedText
            key={chip}
            variant="caption"
            color="textMuted"
            numberOfLines={1}
            maxFontSizeMultiplier={1.2}>
            {chip}
          </ThemedText>
        ),
      )}
    </PressableScale>
  );
}

/**
 * A small deck over two piles: "I'm guessing" on the left and "I know this" on the right. Drag
 * the top thought toward a pile, or tap the pile. `onTap` is a tap on a pile, which the screen
 * may ignore for a moment; `onPlace` is a finished swipe.
 */
export function SortDeck({
  placed,
  finished,
  stacked = false,
  onPlace,
  onTap,
}: {
  placed: LineSide[];
  /** The last card has flown off: the piles take its room, and the thought that was both splits. */
  finished: boolean;
  /** One pile above the other, when the text is too large for them to sit side by side. */
  stacked?: boolean;
  onPlace: (side: LineSide) => void;
  onTap: (side: LineSide) => void;
}) {
  const drag = useSharedValue(0);
  const chips = finished ? sortedChips(placed) : null;
  const kept = (side: LineSide) =>
    chips?.[side] ??
    SORT_LINES.flatMap(({ chip }, index) =>
      placed[index] === side ? [typeof chip === 'string' ? chip : chip[side]] : [],
    );
  return (
    <View style={[styles.deck, finished && styles.deckFinished]}>
      {finished ? null : (
        <View style={styles.cards}>
          {SORT_LINES.map((line, index) => (
            <SortCard
              key={line.id}
              testID={`sort-${line.id}`}
              text={line.text}
              count={`${index + 1} OF ${SORT_LINES.length}`}
              tint={line.tint}
              depth={Math.max(0, index - placed.length)}
              placed={placed[index] ?? null}
              drag={drag}
              hint={index === 0 && placed.length === 0}
              onPlace={onPlace}
            />
          ))}
        </View>
      )}
      <View
        testID={finished ? 'try-sorted' : undefined}
        style={[stacked ? styles.pilesStacked : styles.piles]}>
        {(['assumed', 'known'] as const).map((side) => (
          <View key={side} style={stacked ? null : styles.flex}>
            <Pile
              side={side}
              kept={kept(side)}
              finished={finished}
              drag={drag}
              onPress={() => onTap(side)}
            />
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  deck: {
    flex: 1,
    gap: spacing.md,
    padding: spacing.md,
  },
  // With the cards gone, the piles move to the middle of the stage.
  deckFinished: {
    justifyContent: 'center',
  },
  cards: {
    flex: 1,
    minHeight: 132,
  },
  card: {
    borderRadius: spacing.lg,
    bottom: spacing.md,
    left: spacing.xs,
    padding: spacing.md,
    position: 'absolute',
    right: spacing.xs,
    top: 0,
  },
  middle: {
    flex: 1,
    justifyContent: 'center',
  },
  text: {
    textAlign: 'center',
  },
  piles: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  pilesStacked: {
    gap: spacing.sm,
  },
  pile: {
    borderRadius: radius.lg,
    gap: 2,
    minHeight: minTouchTarget + spacing.xl + spacing.sm,
    overflow: 'hidden',
    paddingHorizontal: spacing.sm + spacing.xs,
    paddingVertical: spacing.sm + spacing.xs,
  },
  pileFinished: {
    flexGrow: 1,
    minHeight: 200,
  },
  pileGlow: {
    borderRadius: radius.lg,
  },
  chip: {
    borderRadius: radius.md,
    marginTop: spacing.sm,
    paddingHorizontal: spacing.sm + spacing.xs,
    paddingVertical: spacing.sm + 2,
  },
  pileLabel: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: spacing.xs + 2,
  },
  flex: {
    flex: 1,
  },
});

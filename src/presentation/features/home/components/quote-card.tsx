import { useIsFocused } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  cancelAnimation,
  Easing,
  interpolate,
  interpolateColor,
  type SharedValue,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated';

import { pickQuote } from '@/domain/wellbeing/quotes';
import { HeroPanel } from '@/presentation/components/hero-panel';
import { PressableScale } from '@/presentation/components/pressable-scale';
import { ThemedText } from '@/presentation/components/themed-text';
import { Glitter } from '@/presentation/features/home/components/glitter';
import { HILLS_HEIGHT, SkyScene } from '@/presentation/features/home/components/sky-scene';
import { useTheme } from '@/presentation/hooks/use-theme';
import { timeOfDay } from '@/presentation/lib/dates';
import { haptic } from '@/presentation/lib/haptics';
import { skies } from '@/presentation/theme/skies';
import { maxFontScale, spacing, typography } from '@/presentation/theme/tokens';

/** Lets the screen settle before the first word arrives. */
const WAIT_MS = 500;
/** Between one word and the next, and how long each takes to settle. */
const WORD_GAP_MS = 130;
const WORD_MS = 900;
/** How far to the right each word starts. */
const DRIFT = 28;

function Word({
  text,
  index,
  elapsed,
}: {
  text: string;
  index: number;
  /** Milliseconds since the first word set off. */
  elapsed: SharedValue<number>;
}) {
  const { colors } = useTheme();
  const style = useAnimatedStyle(() => {
    const along = Math.min(1, Math.max(0, (elapsed.get() - index * WORD_GAP_MS) / WORD_MS));
    const settled = 1 - Math.pow(1 - along, 3);
    return {
      opacity: settled,
      color: interpolateColor(along, [0.4, 1], [colors.glitter, colors.onStage]),
      transform: [{ translateX: interpolate(settled, [0, 1], [DRIFT, 0]) }],
    };
  });
  return (
    <Animated.Text maxFontSizeMultiplier={maxFontScale.title} style={[typography.title, style]}>
      {text}
    </Animated.Text>
  );
}

/**
 * What Home is about: a gentle line, a different one each time the app opens. Its words drift in
 * one by one, golden at first, then stay still to be read while a few sparkles twinkle. They
 * arrive again on coming back to Home, or with a tap. Behind them, a small scene follows the time
 * of day. With reduced motion it's all simply there.
 */
export function QuoteCard() {
  // Picked once, so it doesn't change while the person is looking at it.
  const [quote] = useState(() => pickQuote());
  const [plays, setPlays] = useState(0);
  const reduceMotion = useReducedMotion();
  const focused = useIsFocused();
  const words = quote.split(' ');
  const time = timeOfDay();
  const length = (words.length - 1) * WORD_GAP_MS + WORD_MS;
  const elapsed = useSharedValue(reduceMotion ? length : 0);

  useEffect(() => {
    if (reduceMotion) {
      elapsed.set(length);
      return;
    }
    if (!focused) {
      return;
    }
    elapsed.set(0);
    elapsed.set(
      withDelay(
        plays === 0 ? WAIT_MS : 0,
        withTiming(length, { duration: length, easing: Easing.linear }),
      ),
    );
    return () => cancelAnimation(elapsed);
  }, [elapsed, focused, length, plays, reduceMotion]);

  return (
    <PressableScale
      testID="home-quote"
      accessibilityRole={reduceMotion ? 'text' : 'button'}
      accessibilityLabel={`A thought for today. ${quote}`}
      accessibilityHint={reduceMotion ? undefined : 'Plays the words again'}
      disabled={reduceMotion}
      onPress={() => {
        haptic('confirm');
        setPlays(plays + 1);
      }}>
      <HeroPanel base={skies[time].base} glow={skies[time].glow} style={styles.panel}>
        <SkyScene time={time} />
        <ThemedText variant="overline" color="onStageMuted">
          A THOUGHT FOR TODAY
        </ThemedText>
        <View style={styles.words}>
          {words.map((word, index) => (
            <Word key={index} text={word} index={index} elapsed={elapsed} />
          ))}
        </View>
        <Glitter running={focused && !reduceMotion} />
      </HeroPanel>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  panel: {
    gap: spacing.md,
    paddingBottom: HILLS_HEIGHT + spacing.md,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.lg,
  },
  // Each word is its own piece, so the row makes the spaces between them.
  words: {
    columnGap: spacing.sm,
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
});

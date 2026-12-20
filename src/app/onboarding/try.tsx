import { useState } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';

import type { LineSide } from '@/domain/clarity/types';
import { Button } from '@/presentation/components/button';
import { FadeIn } from '@/presentation/components/fade-in';
import { ThemedText } from '@/presentation/components/themed-text';
import { OnboardingScreen } from '@/presentation/features/onboarding/components/onboarding-screen';
import { SortDeck } from '@/presentation/features/onboarding/components/sort-deck';
import { Stage, useStageHeight } from '@/presentation/features/onboarding/components/stage';
import { SORT_LINES } from '@/presentation/features/onboarding/content';
import { useGoToStep } from '@/presentation/features/onboarding/navigation';
import { useSequence } from '@/presentation/hooks/use-sequence';
import { announce } from '@/presentation/lib/announce';
import { DOUBLE_TAP_MS } from '@/presentation/lib/double-tap';
import { haptic } from '@/presentation/lib/haptics';
import { sound } from '@/presentation/lib/sounds';
import { largeText, maxFontScale, spacing, typography } from '@/presentation/theme/tokens';

/** The piles sit on the stage, in the room the footer's buttons would otherwise take. */
const ROOM_FOR_PILES = 64;

/**
 * The app's one big idea, to try in three swipes: a thought on top, and two piles to put it on.
 * Nothing here is scored or saved.
 */
export default function TryScreen() {
  const goTo = useGoToStep();
  const height = useStageHeight();
  const { fontScale, width } = useWindowDimensions();
  const [placed, setPlaced] = useState<LineSide[]>([]);
  const [finished, setFinished] = useState(false);
  const [settling, setSettling] = useState(false);
  const sorted = placed.length === SORT_LINES.length;
  // Room for a two-line takeaway, so the deck never jumps.
  const twoLines = 2 * typography.body.lineHeight * Math.min(fontScale, maxFontScale.body);
  // Side by side, larger text would break "guessing" in the middle.
  const stacked = fontScale > (width < 360 ? 1.1 : largeText);

  // The last card flies off before everything changes at once. Until then the same two buttons
  // stay put, so a double tap can't press the one that replaces them.
  useSequence(sorted, (schedule) => schedule(() => setFinished(true), DOUBLE_TAP_MS));
  // The next thought is under those buttons too, so a double tap mustn't sort it unread.
  useSequence(settling, (schedule) => schedule(() => setSettling(false), DOUBLE_TAP_MS));
  const explained = finished ? placed.length : Math.min(placed.length, SORT_LINES.length - 1);
  const takeaway = explained > 0 ? SORT_LINES[explained - 1].takeaway : null;

  const place = (side: LineSide) => {
    if (sorted) {
      return;
    }
    const next = SORT_LINES[placed.length + 1];
    haptic(next ? 'selection' : 'success');
    sound(next ? 'settle' : 'done');
    setPlaced([...placed, side]);
    setSettling(true);
    // Nothing the reader is on has changed, so say what did.
    announce([SORT_LINES[placed.length].takeaway, next?.text].filter(Boolean).join(' '));
  };

  const tap = (side: LineSide) => {
    if (!settling) {
      place(side);
    }
  };

  return (
    <OnboardingScreen
      step="try"
      right={
        finished ? null : (
          <Button
            testID="try-skip"
            variant="quiet"
            label="Skip"
            accessibilityHint="Goes on without trying this"
            onPress={() => goTo('promise')}
          />
        )
      }
      footer={
        finished ? (
          <Button
            testID="try-continue"
            label="Continue"
            icon="arrow-forward"
            haptic="confirm"
            onPress={() => goTo('promise')}
          />
        ) : null
      }>
      <View style={styles.header}>
        <ThemedText variant="display" accessibilityRole="header">
          Know it, or guessing?
        </ThemedText>
        <FadeIn key={explained} style={{ minHeight: twoLines }}>
          <ThemedText color={takeaway ? 'text' : 'textMuted'}>
            {takeaway ?? 'Drag each thought to a side, or tap a side. No wrong answers.'}
          </ThemedText>
        </FadeIn>
      </View>

      {/* The same panel throughout: at the end the piles grow to show what's on each. */}
      <Stage
        style={
          stacked ? { minHeight: height + ROOM_FOR_PILES } : { height: height + ROOM_FOR_PILES }
        }>
        <SortDeck
          placed={placed}
          finished={finished}
          stacked={stacked}
          onPlace={place}
          onTap={tap}
        />
      </Stage>
    </OnboardingScreen>
  );
}

const styles = StyleSheet.create({
  header: {
    gap: spacing.xs,
  },
});

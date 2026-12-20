import { useState } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';

import type { LineSide } from '@/domain/clarity/types';
import { Button } from '@/presentation/components/button';
import { FadeIn } from '@/presentation/components/fade-in';
import { PopIn } from '@/presentation/components/pop-in';
import { ThemedText } from '@/presentation/components/themed-text';
import { OnboardingScreen } from '@/presentation/features/onboarding/components/onboarding-screen';
import { SortDeck } from '@/presentation/features/onboarding/components/sort-deck';
import { Stage, useStageHeight } from '@/presentation/features/onboarding/components/stage';
import { SIDE_LABEL, SORT_LINES, sortedChips } from '@/presentation/features/onboarding/content';
import { useGoToStep } from '@/presentation/features/onboarding/navigation';
import { useSequence } from '@/presentation/hooks/use-sequence';
import { useTheme } from '@/presentation/hooks/use-theme';
import { announce } from '@/presentation/lib/announce';
import { DOUBLE_TAP_MS } from '@/presentation/lib/double-tap';
import { haptic } from '@/presentation/lib/haptics';
import { largeText, maxFontScale, radius, spacing, typography } from '@/presentation/theme/tokens';

const FINISHED = 'That’s the whole idea.';

/** The app's one big idea, to try in three swipes. Nothing here is scored or saved. */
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
    setPlaced([...placed, side]);
    setSettling(true);
    // Nothing the reader is on has changed, so say what did.
    announce(`${SORT_LINES[placed.length].takeaway} ${next ? next.text : FINISHED}`);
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
        ) : (
          <View style={stacked ? styles.stacked : styles.sideBySide}>
            {(['assumed', 'known'] as const).map((side) => (
              <View key={side} style={stacked ? null : styles.flex}>
                <Button
                  testID={`try-${side}`}
                  variant="secondary"
                  label={SIDE_LABEL[side]}
                  onPress={() => tap(side)}
                />
              </View>
            ))}
          </View>
        )
      }>
      <View style={styles.header}>
        <FadeIn key={finished ? 'finished' : 'sorting'}>
          <ThemedText variant="display" accessibilityRole="header">
            {finished ? FINISHED : 'Know it, or guessing?'}
          </ThemedText>
        </FadeIn>
        <FadeIn key={explained} style={{ minHeight: twoLines }}>
          <ThemedText color={takeaway ? 'text' : 'textMuted'}>
            {takeaway ?? 'Swipe each thought, or tap below.'}
          </ThemedText>
        </FadeIn>
      </View>

      {/* The same panel throughout, so nothing jumps; it only grows if the chips need more room. */}
      <Stage style={finished ? { minHeight: height } : { height }}>
        {finished ? <Sorted placed={placed} /> : <SortDeck placed={placed} onPlace={place} />}
      </Stage>
    </OnboardingScreen>
  );
}

/** The two kept apart, with each thought where the person put it. */
function Sorted({ placed }: { placed: LineSide[] }) {
  const { colors } = useTheme();
  const chips = sortedChips(placed);
  return (
    <View testID="try-sorted" style={styles.sorted}>
      {(['known', 'assumed'] as const).map((side, group) => (
        <View key={side} style={styles.group}>
          <ThemedText variant="overline" color="onStageMuted">
            {side === 'known' ? 'WHAT I KNOW' : 'WHAT I’M GUESSING'}
          </ThemedText>
          {chips[side].map((chip, index) => (
            <PopIn key={chip} delay={(group * 2 + index) * 110}>
              <View
                style={[
                  styles.chip,
                  { backgroundColor: side === 'known' ? colors.surface : colors.peach },
                ]}>
                <ThemedText variant="label">{chip}</ThemedText>
              </View>
            </PopIn>
          ))}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    gap: spacing.xs,
  },
  sideBySide: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  stacked: {
    gap: spacing.sm,
  },
  flex: {
    flex: 1,
  },
  sorted: {
    flexGrow: 1,
    gap: spacing.lg,
    justifyContent: 'center',
    padding: spacing.lg,
  },
  group: {
    alignItems: 'flex-start',
    gap: spacing.sm,
  },
  chip: {
    borderRadius: radius.lg,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm + 2,
  },
});

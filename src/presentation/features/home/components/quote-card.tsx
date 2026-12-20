import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { pickQuote } from '@/domain/wellbeing/quotes';
import { ThemedText } from '@/presentation/components/themed-text';
import { HOME_BADGE } from '@/presentation/features/pause/components/pause-card';
import { useTheme } from '@/presentation/hooks/use-theme';
import { fontFamily } from '@/presentation/theme/fonts';
import { elevation, radius, spacing } from '@/presentation/theme/tokens';

/** A gentle line on Home, a different one each time the app opens. */
export function QuoteCard() {
  const { colors } = useTheme();
  // Picked once, so it doesn't change while the person is looking at it.
  const [quote] = useState(() => pickQuote());

  return (
    <View
      testID="home-quote"
      accessible
      accessibilityLabel={`A thought for today. ${quote}`}
      style={[styles.card, { backgroundColor: colors.surface, boxShadow: elevation.raised }]}>
      <View
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        style={[styles.badge, { backgroundColor: colors.peachSoft }]}>
        <ThemedText color="primary" style={styles.mark}>
          “
        </ThemedText>
      </View>
      <View style={styles.copy}>
        <ThemedText variant="overline" color="textMuted">
          A THOUGHT FOR TODAY
        </ThemedText>
        <ThemedText variant="heading" style={styles.quote}>
          {quote}
        </ThemedText>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    alignItems: 'center',
    borderRadius: radius.lg,
    flexDirection: 'row',
    gap: spacing.md,
    padding: spacing.md,
  },
  badge: {
    alignItems: 'center',
    borderRadius: radius.pill,
    height: HOME_BADGE,
    justifyContent: 'center',
    width: HOME_BADGE,
  },
  // The mark's glyph sits high in its line, so it's nudged down to look centred.
  mark: {
    fontFamily: fontFamily.display,
    fontSize: 40,
    lineHeight: 40,
    marginTop: spacing.md,
  },
  copy: {
    flex: 1,
    gap: 2,
  },
  // Only the semibold weight of the display face is loaded, so no other weight is asked for.
  quote: {
    fontFamily: fontFamily.display,
  },
});

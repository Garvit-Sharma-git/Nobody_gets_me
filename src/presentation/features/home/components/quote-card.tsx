import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { pickQuote } from '@/domain/wellbeing/quotes';
import { ThemedText } from '@/presentation/components/themed-text';
import { useTheme } from '@/presentation/hooks/use-theme';
import { fontFamily } from '@/presentation/theme/fonts';
import { radius, spacing } from '@/presentation/theme/tokens';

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
      style={[styles.card, { backgroundColor: colors.peachSoft }]}>
      <ThemedText
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        color="primary"
        style={styles.mark}>
        “
      </ThemedText>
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
    borderRadius: radius.lg,
    flexDirection: 'row',
    gap: spacing.sm + spacing.xs,
    padding: spacing.lg,
  },
  mark: {
    fontFamily: fontFamily.display,
    fontSize: 44,
    lineHeight: 44,
  },
  copy: {
    flex: 1,
    gap: spacing.xs,
  },
  // Only the semibold weight of the display face is loaded, so no other weight is asked for.
  quote: {
    fontFamily: fontFamily.display,
  },
});

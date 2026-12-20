import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { PressableScale } from '@/presentation/components/pressable-scale';
import { ThemedText } from '@/presentation/components/themed-text';
import { useTheme } from '@/presentation/hooks/use-theme';
import type { ColorName } from '@/presentation/theme/colors';
import { elevation, radius, spacing } from '@/presentation/theme/tokens';

/** A tall, colourful way into something, with a little picture above its name. */
export function Tile({
  title,
  caption,
  hint,
  background,
  art,
  onPress,
  testID,
}: {
  title: string;
  caption: string;
  hint: string;
  /** One of the pastels; dark and muted text read well on them all. */
  background: ColorName;
  /** Decorative, so it's hidden from screen readers. */
  art: ReactNode;
  onPress: () => void;
  testID: string;
}) {
  const { colors } = useTheme();
  return (
    <PressableScale
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityHint={hint}
      onPress={onPress}
      style={[styles.tile, { backgroundColor: colors[background], boxShadow: elevation.raised }]}>
      <View
        pointerEvents="none"
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        style={styles.art}>
        {art}
      </View>
      <View>
        <ThemedText variant="label">{title}</ThemedText>
        <ThemedText variant="caption" color="textMuted">
          {caption}
        </ThemedText>
      </View>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  tile: {
    borderRadius: radius.xl,
    // Side by side, both are as tall as the taller one.
    flexGrow: 1,
    gap: spacing.sm,
    justifyContent: 'space-between',
    padding: spacing.md,
  },
  art: {
    alignItems: 'center',
    height: 92,
    justifyContent: 'center',
  },
});

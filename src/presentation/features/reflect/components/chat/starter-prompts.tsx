import { StyleSheet, View } from 'react-native';

import { Icon } from '@/presentation/components/icon';
import { PressableScale } from '@/presentation/components/pressable-scale';
import { ThemedText } from '@/presentation/components/themed-text';
import { useTheme } from '@/presentation/hooks/use-theme';
import { haptic } from '@/presentation/lib/haptics';
import { minTouchTarget, radius, spacing } from '@/presentation/theme/tokens';

/**
 * Up to three ways to start a new chat, above the empty message box, in two rows at most: two
 * side by side, then the third beside a quiet way to hide them. A tap puts the words in the box
 * to change; nothing is sent until the person sends it.
 */
export function StarterPrompts({
  prompts,
  onPick,
  onDismiss,
}: {
  prompts: string[];
  onPick: (text: string) => void;
  onDismiss: () => void;
}) {
  const { colors } = useTheme();
  return (
    <View testID="starter-prompts" accessibilityLabel="Ways to start" style={styles.grid}>
      {prompts.map((text, index) => (
        <PressableScale
          key={text}
          testID={`starter-${index}`}
          accessibilityRole="button"
          accessibilityLabel={text}
          accessibilityHint="Puts these words in the message box, for you to change and send"
          pressedScale={0.97}
          onPress={() => {
            haptic('selection');
            onPick(text);
          }}
          style={[
            styles.prompt,
            index === 2 ? styles.last : styles.half,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}>
          <ThemedText variant="caption" numberOfLines={3}>
            {text}
          </ThemedText>
        </PressableScale>
      ))}
      <PressableScale
        testID="starters-dismiss"
        accessibilityRole="button"
        accessibilityLabel="Hide these suggestions"
        pressedScale={0.9}
        onPress={onDismiss}
        style={[styles.dismiss, { backgroundColor: colors.surfaceMuted }]}>
        <Icon name="close" size={18} color="textMuted" />
      </PressableScale>
    </View>
  );
}

const styles = StyleSheet.create({
  grid: {
    alignItems: 'stretch',
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  prompt: {
    borderRadius: radius.md,
    borderWidth: StyleSheet.hairlineWidth,
    justifyContent: 'center',
    minHeight: minTouchTarget,
    paddingHorizontal: spacing.sm + spacing.xs,
    paddingVertical: spacing.sm,
  },
  // Two to the first row.
  half: {
    flexBasis: '45%',
    flexGrow: 1,
  },
  // The third shares the second row with the close button.
  last: {
    flexBasis: '60%',
    flexGrow: 1,
  },
  dismiss: {
    alignItems: 'center',
    alignSelf: 'center',
    borderRadius: radius.pill,
    height: minTouchTarget,
    justifyContent: 'center',
    width: minTouchTarget,
  },
});

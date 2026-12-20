import { useState } from 'react';
import { StyleSheet } from 'react-native';

import { useSessionStore } from '@/composition/stores';
import { chatGuide } from '@/composition/use-cases';
import { Icon } from '@/presentation/components/icon';
import { PressableScale } from '@/presentation/components/pressable-scale';
import { ThemedText } from '@/presentation/components/themed-text';
import { useSequence } from '@/presentation/hooks/use-sequence';
import { useTheme } from '@/presentation/hooks/use-theme';
import { DOUBLE_TAP_MS } from '@/presentation/lib/double-tap';
import { radius, spacing } from '@/presentation/theme/tokens';

/**
 * Starts a new chat. Once the person has written something that isn't saved, the first tap asks
 * "Start over?" and the second clears it. A double tap only asks, so a slip never throws their
 * words away.
 */
export function NewChatButton({ confirm }: { confirm: boolean }) {
  const { colors } = useTheme();
  const [armedAt, setArmedAt] = useState<number | null>(null);
  const armed = armedAt !== null;

  useSequence(armed, (schedule) => schedule(() => setArmedAt(null), 4000));

  const startOver = () => {
    setArmedAt(null);
    useSessionStore.getState().reset();
    chatGuide.openConversation();
  };

  return (
    <PressableScale
      testID="new-chat"
      accessibilityRole="button"
      accessibilityLabel={armed ? 'Start over, without saving' : 'New chat'}
      accessibilityHint={armed ? 'Tap again to clear this chat. Nothing in it is kept.' : undefined}
      hitSlop={8}
      pressedScale={0.94}
      onPress={() => {
        if (!confirm) {
          startOver();
        } else if (armedAt === null) {
          setArmedAt(Date.now());
        } else if (Date.now() - armedAt >= DOUBLE_TAP_MS) {
          startOver();
        }
      }}
      style={[
        styles.button,
        armed
          ? { backgroundColor: colors.surface, borderColor: colors.danger }
          : { backgroundColor: colors.surfaceMuted, borderColor: 'transparent' },
      ]}>
      {armed ? null : <Icon name="add" size={18} />}
      <ThemedText variant="label" color={armed ? 'danger' : 'text'}>
        {armed ? 'Start over?' : 'New chat'}
      </ThemedText>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  button: {
    alignItems: 'center',
    borderRadius: radius.pill,
    borderWidth: 1.5,
    flexDirection: 'row',
    gap: spacing.xs,
    height: 40,
    paddingHorizontal: spacing.sm + spacing.xs,
  },
});

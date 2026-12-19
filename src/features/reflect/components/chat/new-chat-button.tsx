import { useState } from 'react';
import { StyleSheet } from 'react-native';

import { Icon } from '@/components/icon';
import { PressableScale } from '@/components/pressable-scale';
import { ThemedText } from '@/components/themed-text';
import { chatGuide } from '@/features/reflect/guide';
import { useSessionStore } from '@/features/reflect/session-store';
import { useSequence } from '@/hooks/use-sequence';
import { useTheme } from '@/hooks/use-theme';
import { radius, spacing } from '@/theme/tokens';

/**
 * Starts a new chat. Once the person has written something that isn't saved, the first tap asks
 * "Start over?" and the second clears it, so a stray tap never throws their words away.
 */
export function NewChatButton({ confirm }: { confirm: boolean }) {
  const { colors } = useTheme();
  const [armed, setArmed] = useState(false);

  useSequence(armed, (schedule) => schedule(() => setArmed(false), 4000));

  const startOver = () => {
    setArmed(false);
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
      onPress={() => (armed || !confirm ? startOver() : setArmed(true))}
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

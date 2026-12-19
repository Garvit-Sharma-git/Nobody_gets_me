import { StyleSheet } from 'react-native';

import { Icon } from '@/components/icon';
import { PressableScale } from '@/components/pressable-scale';
import { useStartCall } from '@/features/calls/use-start-call';
import { useTheme } from '@/hooks/use-theme';
import { radius } from '@/theme/tokens';

/** The call button, top right on Home, History and Settings. A call starts with picking a voice. */
export function CallButton() {
  const { colors } = useTheme();
  const startCall = useStartCall();
  return (
    <PressableScale
      testID="call-button"
      accessibilityRole="button"
      accessibilityLabel="Start a call"
      accessibilityHint="Talk a situation through out loud"
      hitSlop={8}
      pressedScale={0.9}
      onPress={startCall}
      style={[styles.button, { backgroundColor: colors.primary }]}>
      <Icon name="call" size={20} color="onPrimary" />
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  button: {
    alignItems: 'center',
    borderRadius: radius.pill,
    height: 44,
    justifyContent: 'center',
    width: 44,
  },
});

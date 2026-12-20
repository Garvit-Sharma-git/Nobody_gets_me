import { StyleSheet, View } from 'react-native';

import { Icon, type IconName } from '@/presentation/components/icon';
import { PressableScale } from '@/presentation/components/pressable-scale';
import { ThemedText } from '@/presentation/components/themed-text';
import { useTheme } from '@/presentation/hooks/use-theme';
import { haptic } from '@/presentation/lib/haptics';
import { radius, spacing } from '@/presentation/theme/tokens';

const SIZE = 68;

function Toggle({
  testID,
  icon,
  label,
  on,
  disabled = false,
  onPress,
}: {
  testID: string;
  icon: IconName;
  label: string;
  on: boolean;
  disabled?: boolean;
  onPress: () => void;
}) {
  const { colors } = useTheme();
  return (
    <View style={styles.control}>
      <PressableScale
        testID={testID}
        accessibilityRole="switch"
        accessibilityLabel={label}
        accessibilityState={{ checked: on, disabled }}
        disabled={disabled}
        pressedScale={0.92}
        onPress={() => {
          haptic('selection');
          onPress();
        }}
        style={[
          styles.button,
          on
            ? { backgroundColor: colors.primary, borderColor: colors.primary }
            : { backgroundColor: colors.surface, borderColor: colors.border },
          disabled && styles.disabled,
        ]}>
        <Icon name={icon} size={28} color={on ? 'onPrimary' : 'text'} />
      </PressableScale>
      <ThemedText variant="caption" color="textMuted" maxFontSizeMultiplier={1.4}>
        {label}
      </ThemedText>
    </View>
  );
}

/**
 * The three call controls, as on any phone call: speaker, mute, and end. Each shows its state
 * by fill as well as colour.
 */
export function CallControls({
  speaker,
  muted,
  canMute,
  onSpeaker,
  onMute,
  onEnd,
}: {
  speaker: boolean;
  muted: boolean;
  /** Mute only means something while the phone is listening. */
  canMute: boolean;
  onSpeaker: () => void;
  onMute: () => void;
  onEnd: () => void;
}) {
  const { colors } = useTheme();
  return (
    <View style={styles.row}>
      <Toggle
        testID="call-speaker"
        icon={speaker ? 'volume-high' : 'volume-low'}
        label="Speaker"
        on={speaker}
        onPress={onSpeaker}
      />
      <Toggle
        testID="call-mute"
        icon={muted ? 'mic-off' : 'mic'}
        label={muted ? 'Unmute' : 'Mute'}
        on={muted}
        disabled={!canMute}
        onPress={onMute}
      />
      <View style={styles.control}>
        <PressableScale
          testID="call-end"
          accessibilityRole="button"
          accessibilityLabel="End call"
          pressedScale={0.92}
          onPress={() => {
            haptic('confirm');
            onEnd();
          }}
          style={[styles.button, { backgroundColor: colors.danger, borderColor: colors.danger }]}>
          <View style={styles.hangUp}>
            <Icon name="call" size={28} color="onPrimary" />
          </View>
        </PressableScale>
        <ThemedText variant="caption" color="textMuted" maxFontSizeMultiplier={1.4}>
          End
        </ThemedText>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    justifyContent: 'space-evenly',
    paddingVertical: spacing.sm,
  },
  control: {
    alignItems: 'center',
    gap: spacing.xs + 2,
    minWidth: SIZE + spacing.md,
  },
  button: {
    alignItems: 'center',
    borderRadius: radius.pill,
    borderWidth: 1.5,
    height: SIZE,
    justifyContent: 'center',
    width: SIZE,
  },
  disabled: {
    opacity: 0.4,
  },
  // A phone turned on its side: the familiar hang-up sign.
  hangUp: {
    transform: [{ rotate: '135deg' }],
  },
});

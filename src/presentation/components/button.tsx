import { StyleSheet } from 'react-native';

import { Icon, type IconName } from '@/presentation/components/icon';
import { PressableScale } from '@/presentation/components/pressable-scale';
import { ThemedText } from '@/presentation/components/themed-text';
import { useTheme } from '@/presentation/hooks/use-theme';
import { haptic, type HapticKind } from '@/presentation/lib/haptics';
import { sound, type SoundKind } from '@/presentation/lib/sounds';
import type { ColorName } from '@/presentation/theme/colors';
import { minTouchTarget, radius, spacing } from '@/presentation/theme/tokens';

type ButtonVariant = 'primary' | 'secondary' | 'quiet' | 'danger';

type ButtonProps = {
  label: string;
  onPress: () => void;
  variant?: ButtonVariant;
  disabled?: boolean;
  /** Haptic to play when pressed. Leave unset for everyday taps. */
  haptic?: HapticKind;
  /** Soft sound for a moment worth marking, such as keeping a card. Leave unset otherwise. */
  sound?: SoundKind;
  icon?: IconName;
  /** Spoken label, when the visible one includes an emoji or symbol. */
  accessibilityLabel?: string;
  accessibilityHint?: string;
  testID?: string;
};

function colorsFor(variant: ButtonVariant, disabled: boolean) {
  if (disabled) {
    return {
      background: variant === 'quiet' ? 'transparent' : 'surfaceMuted',
      label: 'textMuted',
    } as const;
  }
  switch (variant) {
    case 'primary':
      return { background: 'primary', label: 'onPrimary' } as const;
    case 'secondary':
      return { background: 'surface', label: 'text' } as const;
    case 'danger':
      return { background: 'surface', label: 'danger' } as const;
    case 'quiet':
      return { background: 'transparent', label: 'primary' } as const;
  }
}

export function Button({
  label,
  onPress,
  variant = 'primary',
  disabled = false,
  haptic: hapticKind,
  sound: soundKind,
  icon,
  accessibilityLabel,
  accessibilityHint,
  testID,
}: ButtonProps) {
  const { colors } = useTheme();
  const tone = colorsFor(variant, disabled);
  const labelColor: ColorName = tone.label;

  return (
    <PressableScale
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={() => {
        if (hapticKind) {
          haptic(hapticKind);
        }
        if (soundKind) {
          sound(soundKind);
        }
        onPress();
      }}
      style={[
        styles.base,
        variant === 'quiet' ? styles.quiet : styles.solid,
        {
          backgroundColor:
            tone.background === 'transparent' ? 'transparent' : colors[tone.background],
        },
        variant === 'secondary' && {
          borderColor: colors.border,
          borderWidth: StyleSheet.hairlineWidth,
        },
        variant === 'danger' && { borderColor: colors.danger, borderWidth: 1 },
      ]}>
      <ThemedText variant={variant === 'quiet' ? 'label' : 'bodyStrong'} color={labelColor}>
        {label}
      </ThemedText>
      {icon ? <Icon name={icon} size={20} color={labelColor} /> : null}
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  base: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: spacing.sm,
    justifyContent: 'center',
  },
  solid: {
    borderRadius: radius.pill,
    minHeight: 56,
    paddingHorizontal: spacing.lg,
  },
  quiet: {
    borderRadius: radius.md,
    minHeight: minTouchTarget,
    paddingHorizontal: spacing.md,
  },
});

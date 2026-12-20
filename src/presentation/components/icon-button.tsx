import { StyleSheet } from 'react-native';

import { Icon, type IconName } from '@/presentation/components/icon';
import { PressableScale } from '@/presentation/components/pressable-scale';
import { useTheme } from '@/presentation/hooks/use-theme';
import { radius } from '@/presentation/theme/tokens';

/** A round icon-only button for top bars: back, close, settings. */
export function IconButton({
  icon,
  label,
  onPress,
  testID,
}: {
  icon: IconName;
  label: string;
  onPress: () => void;
  testID?: string;
}) {
  const { colors } = useTheme();
  return (
    <PressableScale
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={8}
      pressedScale={0.9}
      onPress={onPress}
      style={[styles.button, { backgroundColor: colors.surfaceMuted }]}>
      <Icon name={icon} size={22} />
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  button: {
    alignItems: 'center',
    borderRadius: radius.pill,
    height: 40,
    justifyContent: 'center',
    width: 40,
  },
});

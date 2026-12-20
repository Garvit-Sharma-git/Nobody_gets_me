import { StyleSheet, Switch, type SwitchProps } from 'react-native';

import { useTheme } from '@/presentation/hooks/use-theme';

/**
 * The app's on/off switch. React Native pins an iPhone switch to the top of its row, so this one
 * centres itself beside its label.
 */
export function Toggle(props: Omit<SwitchProps, 'style' | 'trackColor'>) {
  const { colors } = useTheme();
  return (
    <Switch
      {...props}
      trackColor={{ true: colors.primary, false: colors.border }}
      style={styles.toggle}
    />
  );
}

const styles = StyleSheet.create({
  toggle: {
    alignSelf: 'center',
  },
});

import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { spacing } from '@/presentation/theme/tokens';

/**
 * The bar at the top of every full screen. Its three slots never move: back or Settings on the
 * left, something about the screen in the middle, such as progress, and one action, such as Skip
 * or the call button, on the right. That way people always know where to look.
 */
export function TopBar({
  left,
  center,
  right,
}: {
  left?: ReactNode;
  center?: ReactNode;
  right?: ReactNode;
}) {
  return (
    <View style={styles.bar}>
      <View style={styles.side}>{left}</View>
      <View style={styles.center}>{center}</View>
      <View style={[styles.side, styles.sideEnd]}>{right}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    alignItems: 'center',
    flexDirection: 'row',
    minHeight: 56,
    paddingHorizontal: spacing.md,
  },
  side: {
    flexBasis: 96,
    flexDirection: 'row',
  },
  sideEnd: {
    justifyContent: 'flex-end',
  },
  center: {
    alignItems: 'center',
    flex: 1,
  },
});

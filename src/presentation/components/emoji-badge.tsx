import { StyleSheet, Text, View } from 'react-native';

import { PopIn } from '@/presentation/components/pop-in';
import { useTheme } from '@/presentation/hooks/use-theme';
import type { ColorName } from '@/presentation/theme/colors';

/** A large emoji in a soft pastel circle. Sets a screen's mood at a glance; decorative. */
export function EmojiBadge({
  emoji,
  tint = 'butter',
  size = 64,
}: {
  emoji: string;
  tint?: ColorName;
  size?: number;
}) {
  const { colors } = useTheme();
  return (
    <PopIn>
      <View
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        style={[
          styles.badge,
          { backgroundColor: colors[tint], borderRadius: size / 2, height: size, width: size },
        ]}>
        <Text allowFontScaling={false} style={{ fontSize: size * 0.46 }}>
          {emoji}
        </Text>
      </View>
    </PopIn>
  );
}

const styles = StyleSheet.create({
  badge: {
    alignItems: 'center',
    justifyContent: 'center',
  },
});

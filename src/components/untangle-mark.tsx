import { View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { useTheme } from '@/hooks/use-theme';
import type { ColorName } from '@/theme/colors';

/**
 * The Untangle mark: one thread that loops like a knot, then pulls out into a straight line.
 * It stands for making sense of something, so it appears wherever someone starts untangling.
 * Decorative: the button around it carries the label. The wrapping view hides it from screen
 * readers and keeps it layered above any background drawn behind it.
 */
export function UntangleMark({
  size = 32,
  color = 'onPrimary',
}: {
  size?: number;
  color?: ColorName;
}) {
  const { colors } = useTheme();
  return (
    <View
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{ height: size, width: size }}>
      <Svg width={size} height={size} viewBox="0 0 32 32" fill="none">
        <Path
          d="M6 24 C2.5 18 5 9.5 11.5 9.5 C16.5 9.5 16.5 17 12 18 C8 19 7.5 13.5 11.5 12 C15.5 10.5 18.5 13 20 15 C21 16 22 16 24 16 L29 16"
          stroke={colors[color]}
          strokeWidth={2.6}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </Svg>
    </View>
  );
}

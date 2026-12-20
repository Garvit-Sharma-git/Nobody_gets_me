import { View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { useTheme } from '@/presentation/hooks/use-theme';
import type { ColorName } from '@/presentation/theme/colors';

/**
 * The Untangle mark: one thread in a knot that pulls out into a straight line, the same as on the
 * app icon. It stands for making sense of something, so it appears wherever someone starts
 * untangling.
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
          d="M21.93 12.93C21.13 11.82 19.94 11.04 18.64 10.64C16.76 10.07 14.77 10.27 12.95 10.94C10.45 11.85 7.55 13.94 6.1 16.18C5.22 17.53 4.71 19.11 4.83 20.72C5.01 23.04 6.5 24.96 8.82 25.43C11.59 25.99 14.17 24.29 15.4 21.87C16.36 19.99 16.52 17.84 16.16 15.79C15.72 13.22 14.44 10.25 12.52 8.45C10.55 6.61 7.55 5.73 5.11 7.22C3.1 8.45 2.4 10.87 3.02 13.07C3.44 14.57 4.4 15.84 5.62 16.77C6.46 17.41 7.41 17.89 8.41 18.23C10.52 18.94 12.53 18.98 14.73 18.98L29.2 18.98"
          stroke={colors[color]}
          strokeWidth={2.6}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </Svg>
    </View>
  );
}

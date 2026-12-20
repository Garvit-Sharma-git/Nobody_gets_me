import { Text, type TextProps } from 'react-native';

import { useTheme } from '@/presentation/hooks/use-theme';
import type { ColorName } from '@/presentation/theme/colors';
import { maxFontScale, typography, type TypographyVariant } from '@/presentation/theme/tokens';

export type ThemedTextProps = TextProps & {
  variant?: TypographyVariant;
  color?: ColorName;
};

// Short, prominent text: headings and card labels.
const HEADINGS = new Set<TypographyVariant>(['display', 'title', 'heading', 'label']);

export function ThemedText({ variant = 'body', color = 'text', style, ...rest }: ThemedTextProps) {
  const { colors } = useTheme();
  const isHeading = HEADINGS.has(variant);
  return (
    <Text
      maxFontSizeMultiplier={maxFontScale[variant]}
      // Headings avoid stranding a single word on their last line.
      lineBreakStrategyIOS={isHeading ? 'push-out' : undefined}
      textBreakStrategy={isHeading ? 'balanced' : undefined}
      style={[typography[variant], { color: colors[color] }, style]}
      {...rest}
    />
  );
}

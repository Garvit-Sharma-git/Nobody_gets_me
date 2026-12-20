import { useState, type Ref } from 'react';
import {
  Platform,
  StyleSheet,
  TextInput,
  type TextInputInstance,
  type TextInputProps,
  type TextStyle,
} from 'react-native';

import { useTheme } from '@/presentation/hooks/use-theme';
import { radius, spacing, typography } from '@/presentation/theme/tokens';

/** A roomy, calm multi-line text field. */
export function TextArea({
  ref,
  minHeight = 140,
  style,
  onFocus,
  onBlur,
  ...rest
}: TextInputProps & { minHeight?: number; ref?: Ref<TextInputInstance> }) {
  const { colors } = useTheme();
  const [focused, setFocused] = useState(false);
  return (
    <TextInput
      ref={ref}
      multiline
      textAlignVertical="top"
      placeholderTextColor={colors.textMuted}
      selectionColor={colors.primary}
      onFocus={(event) => {
        setFocused(true);
        onFocus?.(event);
      }}
      onBlur={(event) => {
        setFocused(false);
        onBlur?.(event);
      }}
      style={[
        styles.input,
        typography.body,
        {
          backgroundColor: colors.surface,
          borderColor: focused ? colors.primary : colors.border,
          color: colors.text,
          minHeight,
        },
        // The teal border is the focus indicator, so drop the browser's own ring on web.
        Platform.OS === 'web' && styles.noOutline,
        style,
      ]}
      {...rest}
    />
  );
}

const styles = StyleSheet.create({
  // React Native's types don't model 'none'; this style only ever applies on web.
  noOutline: { outlineStyle: 'none' } as unknown as TextStyle,
  input: {
    borderRadius: radius.lg,
    borderWidth: 1.5,
    paddingHorizontal: spacing.md,
    paddingTop: spacing.md,
    paddingBottom: spacing.md,
  },
});

import { useState } from 'react';
import {
  Platform,
  StyleSheet,
  TextInput,
  type TextInputProps,
  type TextStyle,
  View,
} from 'react-native';

import { Icon } from '@/presentation/components/icon';
import { PressableScale } from '@/presentation/components/pressable-scale';
import { ThemedText } from '@/presentation/components/themed-text';
import { useTheme } from '@/presentation/hooks/use-theme';
import { minTouchTarget, radius, spacing, typography } from '@/presentation/theme/tokens';

/**
 * One labelled line of a form. A password field can be shown or hidden; the label stays above
 * the box, so it's never lost once someone starts typing.
 */
export function AuthField({
  label,
  hint,
  secret = false,
  testID,
  ...rest
}: Omit<TextInputProps, 'secureTextEntry' | 'style'> & {
  label: string;
  hint?: string;
  /** A password: hidden as it's typed, with a button to show it. */
  secret?: boolean;
  testID: string;
}) {
  const { colors } = useTheme();
  const [focused, setFocused] = useState(false);
  const [shown, setShown] = useState(false);

  return (
    <View style={styles.field}>
      <ThemedText variant="label">{label}</ThemedText>
      <View
        style={[
          styles.box,
          {
            backgroundColor: colors.surface,
            borderColor: focused ? colors.primary : colors.border,
          },
        ]}>
        <TextInput
          testID={testID}
          accessibilityLabel={label}
          accessibilityHint={hint}
          placeholderTextColor={colors.textMuted}
          selectionColor={colors.primary}
          autoCapitalize="none"
          autoCorrect={false}
          secureTextEntry={secret && !shown}
          onFocus={(event) => {
            setFocused(true);
            rest.onFocus?.(event);
          }}
          onBlur={(event) => {
            setFocused(false);
            rest.onBlur?.(event);
          }}
          style={[
            styles.input,
            typography.body,
            { color: colors.text },
            Platform.OS === 'web' && styles.noOutline,
          ]}
          {...rest}
        />
        {secret ? (
          <PressableScale
            testID={`${testID}-show`}
            accessibilityRole="button"
            accessibilityLabel={shown ? 'Hide password' : 'Show password'}
            hitSlop={8}
            pressedScale={0.9}
            onPress={() => setShown((value) => !value)}
            style={styles.eye}>
            <Icon name={shown ? 'eye-off-outline' : 'eye-outline'} size={20} color="textMuted" />
          </PressableScale>
        ) : null}
      </View>
      {hint ? (
        <ThemedText variant="caption" color="textMuted">
          {hint}
        </ThemedText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  field: {
    gap: spacing.xs + 2,
  },
  box: {
    alignItems: 'center',
    borderRadius: radius.md,
    borderWidth: 1.5,
    flexDirection: 'row',
    minHeight: minTouchTarget + spacing.sm,
    paddingHorizontal: spacing.md,
  },
  input: {
    flex: 1,
    paddingVertical: spacing.sm + spacing.xs,
  },
  // React Native's types don't model 'none'; this style only ever applies on web.
  noOutline: { outlineStyle: 'none' } as unknown as TextStyle,
  eye: {
    alignItems: 'center',
    height: 40,
    justifyContent: 'center',
    marginRight: -spacing.sm,
    width: 40,
  },
});

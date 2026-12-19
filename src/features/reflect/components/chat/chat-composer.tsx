import type { ReactNode } from 'react';
import { Platform, StyleSheet, TextInput, type TextStyle, View } from 'react-native';

import { Icon } from '@/components/icon';
import { PressableScale } from '@/components/pressable-scale';
import { useTheme } from '@/hooks/use-theme';
import { radius, spacing, typography } from '@/theme/tokens';

/** Where the person types. Anything above it, such as a Skip chip, sits in `extra`. */
export function ChatComposer({
  value,
  onChange,
  onSend,
  placeholder,
  disabled = false,
  extra,
}: {
  value: string;
  onChange: (text: string) => void;
  onSend: () => void;
  placeholder: string;
  disabled?: boolean;
  extra?: ReactNode;
}) {
  const { colors } = useTheme();
  const canSend = !disabled && value.trim().length > 0;
  return (
    <View style={styles.wrap}>
      {extra}
      <View style={[styles.bar, { backgroundColor: colors.surface, borderColor: colors.border }]}>
        <TextInput
          testID="chat-input"
          accessibilityLabel={placeholder}
          value={value}
          onChangeText={onChange}
          placeholder={placeholder}
          placeholderTextColor={colors.textMuted}
          selectionColor={colors.primary}
          multiline
          maxLength={2000}
          editable={!disabled}
          style={[
            styles.input,
            typography.callout,
            { color: colors.text },
            Platform.OS === 'web' && styles.noOutline,
          ]}
        />
        <PressableScale
          testID="chat-send"
          accessibilityRole="button"
          accessibilityLabel="Send"
          accessibilityState={{ disabled: !canSend }}
          disabled={!canSend}
          pressedScale={0.9}
          onPress={onSend}
          style={[
            styles.send,
            { backgroundColor: canSend ? colors.primary : colors.surfaceMuted },
          ]}>
          <Icon name="arrow-up" size={20} color={canSend ? 'onPrimary' : 'textMuted'} />
        </PressableScale>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    gap: spacing.sm,
  },
  bar: {
    alignItems: 'flex-end',
    borderRadius: radius.lg,
    borderWidth: 1.5,
    flexDirection: 'row',
    gap: spacing.sm,
    paddingLeft: spacing.md,
    paddingRight: spacing.xs + 2,
    paddingVertical: spacing.xs + 2,
  },
  input: {
    flex: 1,
    maxHeight: 132,
    minHeight: 40,
    paddingTop: spacing.sm,
    paddingBottom: spacing.sm,
  },
  // React Native's types don't model 'none'; this style only ever applies on web.
  noOutline: { outlineStyle: 'none' } as unknown as TextStyle,
  send: {
    alignItems: 'center',
    borderRadius: radius.pill,
    height: 40,
    justifyContent: 'center',
    width: 40,
  },
});

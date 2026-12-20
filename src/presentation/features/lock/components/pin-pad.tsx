import { useEffect, useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

import { Icon } from '@/presentation/components/icon';
import { PressableScale } from '@/presentation/components/pressable-scale';
import { ThemedText } from '@/presentation/components/themed-text';
import { useTheme } from '@/presentation/hooks/use-theme';
import { motion, radius, spacing } from '@/presentation/theme/tokens';

export const PIN_LENGTH = 4;
const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9'];

/**
 * Four dots and a number pad. When the last digit lands it hands the PIN up and clears. A
 * wrong PIN shakes the dots, and the label says so for screen readers.
 */
export function PinPad({
  onComplete,
  attempt,
  error,
  extraKey,
}: {
  onComplete: (pin: string) => void;
  /** Changes each time a PIN is rejected, so the dots shake again. */
  attempt?: number;
  error?: string | null;
  /** Bottom-left key, such as a fingerprint button. */
  extraKey?: ReactNode;
}) {
  const { colors } = useTheme();
  const reduceMotion = useReducedMotion();
  const [digits, setDigits] = useState('');
  const shake = useSharedValue(0);

  useEffect(() => {
    if (attempt && !reduceMotion) {
      shake.set(
        withSequence(
          withTiming(-10, { duration: 60 }),
          withTiming(10, { duration: 80 }),
          withSpring(0, motion.wobble),
        ),
      );
    }
  }, [attempt, reduceMotion, shake]);

  const shakeStyle = useAnimatedStyle(() => ({ transform: [{ translateX: shake.get() }] }));

  const press = (key: string) => {
    const next = `${digits}${key}`.slice(0, PIN_LENGTH);
    if (next.length === PIN_LENGTH) {
      setDigits('');
      onComplete(next);
    } else {
      setDigits(next);
    }
  };

  const keyButton = (key: string) => (
    <PressableScale
      key={key}
      testID={`pin-key-${key}`}
      accessibilityRole="button"
      accessibilityLabel={key}
      pressedScale={0.9}
      onPress={() => press(key)}
      style={[styles.key, { backgroundColor: colors.surface }]}>
      <ThemedText variant="title">{key}</ThemedText>
    </PressableScale>
  );

  return (
    <View style={styles.wrap}>
      <Animated.View
        accessible
        accessibilityLabel={error ?? `${digits.length} of ${PIN_LENGTH} digits entered`}
        style={[styles.dots, shakeStyle]}>
        {Array.from({ length: PIN_LENGTH }, (_, index) => (
          <View
            key={index}
            style={[
              styles.dot,
              {
                backgroundColor: index < digits.length ? colors.primary : 'transparent',
                borderColor: error ? colors.danger : colors.primary,
              },
            ]}
          />
        ))}
      </Animated.View>
      <ThemedText variant="caption" color="danger" style={styles.error}>
        {error ?? ' '}
      </ThemedText>
      <View style={styles.pad}>
        {KEYS.map(keyButton)}
        <View style={styles.key}>{extraKey}</View>
        {keyButton('0')}
        <PressableScale
          testID="pin-delete"
          accessibilityRole="button"
          accessibilityLabel="Delete"
          pressedScale={0.9}
          onPress={() => setDigits((current) => current.slice(0, -1))}
          style={styles.key}>
          <Icon name="backspace-outline" size={26} />
        </PressableScale>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    alignItems: 'center',
    gap: spacing.sm,
  },
  dots: {
    flexDirection: 'row',
    gap: spacing.md,
  },
  dot: {
    borderRadius: radius.pill,
    borderWidth: 2,
    height: 16,
    width: 16,
  },
  error: {
    minHeight: 20,
  },
  pad: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.md,
    justifyContent: 'center',
    maxWidth: 3 * 72 + 2 * spacing.md,
  },
  key: {
    alignItems: 'center',
    borderRadius: radius.pill,
    height: 72,
    justifyContent: 'center',
    width: 72,
  },
});

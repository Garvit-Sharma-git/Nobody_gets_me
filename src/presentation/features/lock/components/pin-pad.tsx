import { useEffect, useRef, useState, type ReactNode } from 'react';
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
 * Four dots and a number pad. When the last digit lands it hands the PIN up, waits while it's
 * checked or saved, and clears. A wrong PIN shakes the dots, and the label says so for screen
 * readers.
 */
export function PinPad({
  onComplete,
  attempt,
  error,
  extraKey,
  disabled = false,
}: {
  onComplete: (pin: string) => void | Promise<void>;
  /** Changes each time a PIN is rejected, so the dots shake again. */
  attempt?: number;
  error?: string | null;
  /** Bottom-left key, such as a fingerprint button. */
  extraKey?: ReactNode;
  /** No digits can be typed, such as after too many wrong PINs. */
  disabled?: boolean;
}) {
  const { colors } = useTheme();
  const reduceMotion = useReducedMotion();
  const [digits, setDigits] = useState('');
  // What's been typed so far, kept up to date between redraws so quick taps all count.
  const typed = useRef('');
  // A PIN is being checked or saved, which can take a second. Kept twice for the same reason.
  const busy = useRef(false);
  const [waiting, setWaiting] = useState(false);
  const message = waiting ? 'One moment…' : error;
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

  const clear = () => {
    typed.current = '';
    busy.current = false;
    setDigits('');
    setWaiting(false);
  };

  const press = (key: string) => {
    if (busy.current) {
      return;
    }
    const next = `${typed.current}${key}`;
    typed.current = next;
    setDigits(next);
    if (next.length < PIN_LENGTH) {
      return;
    }
    const work = onComplete(next);
    if (!work) {
      clear();
      return;
    }
    busy.current = true;
    setWaiting(true);
    work.then(clear, clear);
  };

  const keyButton = (key: string) => (
    <PressableScale
      key={key}
      testID={`pin-key-${key}`}
      accessibilityRole="button"
      accessibilityLabel={key}
      accessibilityState={{ disabled }}
      disabled={disabled}
      pressedScale={0.9}
      onPress={() => press(key)}
      style={[styles.key, { backgroundColor: colors.surface }, disabled && styles.dimmed]}>
      <ThemedText variant="title">{key}</ThemedText>
    </PressableScale>
  );

  return (
    <View style={styles.wrap}>
      <Animated.View
        accessible
        accessibilityLabel={message ?? `${digits.length} of ${PIN_LENGTH} digits entered`}
        style={[styles.dots, shakeStyle]}>
        {Array.from({ length: PIN_LENGTH }, (_, index) => (
          <View
            key={index}
            style={[
              styles.dot,
              {
                backgroundColor: index < digits.length ? colors.primary : 'transparent',
                borderColor: error && !waiting ? colors.danger : colors.primary,
              },
            ]}
          />
        ))}
      </Animated.View>
      <ThemedText
        variant="caption"
        color={waiting ? 'textMuted' : 'danger'}
        accessibilityLiveRegion="polite"
        style={styles.error}>
        {message ?? ' '}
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
          onPress={() => {
            if (busy.current) {
              return;
            }
            typed.current = typed.current.slice(0, -1);
            setDigits(typed.current);
          }}
          style={styles.key}>
          <Icon name="backspace-outline" size={26} />
        </PressableScale>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  dimmed: {
    opacity: 0.4,
  },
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

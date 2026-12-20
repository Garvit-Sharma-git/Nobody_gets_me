import type { ReactNode } from 'react';
import { Pressable, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

import { motion } from '@/presentation/theme/tokens';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

type PressableScaleProps = Omit<PressableProps, 'style' | 'children'> & {
  style?: StyleProp<ViewStyle>;
  children: ReactNode;
  /** Scale while pressed. Small targets can afford a little more. */
  pressedScale?: number;
};

/**
 * A Pressable that responds the instant a finger lands: it shrinks slightly on press-in and
 * settles back with a critically damped spring on release. With reduced motion turned on it
 * dims instead of moving.
 */
export function PressableScale({
  style,
  children,
  pressedScale = 0.97,
  onPressIn,
  onPressOut,
  ...rest
}: PressableScaleProps) {
  const reduceMotion = useReducedMotion();
  const pressed = useSharedValue(0);

  const animatedStyle = useAnimatedStyle(() => {
    const progress = pressed.get();
    return reduceMotion
      ? { opacity: 1 - progress * 0.3 }
      : { transform: [{ scale: 1 - progress * (1 - pressedScale) }] };
  });

  return (
    <AnimatedPressable
      {...rest}
      onPressIn={(event) => {
        pressed.set(withTiming(1, motion.pressIn));
        onPressIn?.(event);
      }}
      onPressOut={(event) => {
        pressed.set(withSpring(0, motion.spring));
        onPressOut?.(event);
      }}
      style={[style, animatedStyle]}>
      {children}
    </AnimatedPressable>
  );
}

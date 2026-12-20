import { useEffect, type ReactNode } from 'react';
import type { StyleProp, ViewStyle } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withSpring,
} from 'react-native-reanimated';

import { motion } from '@/presentation/theme/tokens';

/**
 * Pops content into place with a small, springy overshoot. Reserved for playful moments:
 * chat bubbles, cards and badges arriving. With reduced motion, content simply appears.
 */
export function PopIn({
  delay = 0,
  children,
  style,
}: {
  delay?: number;
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  const reduceMotion = useReducedMotion();
  const progress = useSharedValue(reduceMotion ? 1 : 0);

  useEffect(() => {
    if (reduceMotion) {
      progress.set(1);
      return;
    }
    progress.set(withDelay(delay, withSpring(1, motion.pop)));
  }, [delay, progress, reduceMotion]);

  const animatedStyle = useAnimatedStyle(() => {
    const value = progress.get();
    return {
      opacity: Math.min(1, value * 1.5),
      transform: [{ translateY: (1 - value) * 14 }, { scale: 0.86 + value * 0.14 }],
    };
  });

  return <Animated.View style={[style, animatedStyle]}>{children}</Animated.View>;
}

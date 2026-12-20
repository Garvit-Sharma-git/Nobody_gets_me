import { useEffect, type ReactNode } from 'react';
import type { StyleProp, ViewStyle } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated';

import { motion } from '@/presentation/theme/tokens';

/**
 * Fades content up into place when a screen opens, staggered by `order` so the eye reads top
 * to bottom. It animates only opacity and a small offset, never layout, so text reflows
 * normally while it plays. With reduced motion turned on, content simply appears.
 */
export function FadeIn({
  order = 0,
  children,
  style,
}: {
  order?: number;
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
    progress.set(
      withDelay(
        order * motion.enter.stagger,
        withTiming(1, { duration: motion.enter.duration, easing: Easing.out(Easing.cubic) }),
      ),
    );
  }, [order, progress, reduceMotion]);

  const animatedStyle = useAnimatedStyle(() => ({
    opacity: progress.get(),
    transform: [{ translateY: (1 - progress.get()) * motion.enter.offset }],
  }));

  return <Animated.View style={[style, animatedStyle]}>{children}</Animated.View>;
}

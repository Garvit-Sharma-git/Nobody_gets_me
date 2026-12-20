import { useIsFocused } from 'expo-router';
import { useEffect } from 'react';
import {
  cancelAnimation,
  Easing,
  type SharedValue,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';

/**
 * A slow 0-to-1-and-back loop for quiet decoration, such as a sleeping animal or a drifting moon.
 * It rests while its screen is out of view, and never runs with reduced motion.
 */
export function useAmbientLoop(halfMs: number): SharedValue<number> {
  const focused = useIsFocused();
  const reduceMotion = useReducedMotion();
  const value = useSharedValue(0);

  useEffect(() => {
    if (!focused || reduceMotion) {
      return;
    }
    value.set(0);
    value.set(
      withRepeat(withTiming(1, { duration: halfMs, easing: Easing.inOut(Easing.sin) }), -1, true),
    );
    return () => cancelAnimation(value);
  }, [focused, halfMs, reduceMotion, value]);

  return value;
}

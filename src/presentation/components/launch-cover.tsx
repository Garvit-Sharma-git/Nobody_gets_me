import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { Image, Platform, StyleSheet } from 'react-native';
import Animated, {
  Easing,
  ReduceMotion,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { useTheme } from '@/presentation/hooks/use-theme';
import { motion } from '@/presentation/theme/tokens';

/** The splash screen's `imageWidth` in app.json. They have to match, or the knot jumps. */
const KNOT_WIDTH = 190;

/** The longest to wait for the phone to say the first screen is up, in case it never does. */
export const LONGEST_WAIT_MS = 1000;

/**
 * The splash screen, drawn again by the app. An iPhone can only fade its own splash to a still
 * picture, which is blank if the first screen isn't up yet. So the app lays this exact copy on
 * top, swaps the phone's splash for it, and melts it away once the first screen is there.
 */
export function LaunchCover({ firstScreenUp }: { firstScreenUp: boolean }) {
  const { colors } = useTheme();
  const [drawn, setDrawn] = useState(false);
  const [waitedEnough, setWaitedEnough] = useState(false);
  // The web preview has no splash screen to take over from.
  const [gone, setGone] = useState(Platform.OS === 'web');
  const opacity = useSharedValue(1);

  const covering = drawn || waitedEnough;
  const leaving = (drawn && firstScreenUp) || waitedEnough;

  useEffect(() => {
    const timer = setTimeout(() => setWaitedEnough(true), LONGEST_WAIT_MS);
    return () => clearTimeout(timer);
  }, []);

  // Android only reports the first screen once the phone's splash is out of the way.
  useEffect(() => {
    if (covering) {
      SplashScreen.hide();
    }
  }, [covering]);

  useEffect(() => {
    if (!leaving) {
      return;
    }
    const fade = {
      duration: motion.enter.duration,
      easing: Easing.out(Easing.cubic),
      // Nothing moves, so this plays with reduced motion too. A hard cut would be harsher.
      reduceMotion: ReduceMotion.Never,
    };
    opacity.set(
      withTiming(0, fade, (finished) => {
        if (finished) {
          scheduleOnRN(setGone, true);
        }
      }),
    );
  }, [leaving, opacity]);

  const animatedStyle = useAnimatedStyle(() => ({ opacity: opacity.get() }));

  if (gone) {
    return null;
  }

  return (
    <Animated.View
      testID="launch-cover"
      // Until it starts to leave, taps on it must not reach the buttons underneath.
      pointerEvents={leaving ? 'none' : 'auto'}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[
        StyleSheet.absoluteFill,
        styles.cover,
        { backgroundColor: colors.stage },
        animatedStyle,
      ]}>
      <Image
        testID="launch-knot"
        source={require('../../../assets/images/splash-icon.png')}
        fadeDuration={0}
        onLoadEnd={() => setDrawn(true)}
        style={styles.knot}
      />
      {/* The clock and battery stay white while it's dark behind them. */}
      {leaving ? null : <StatusBar style="light" />}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  cover: {
    alignItems: 'center',
    justifyContent: 'center',
    // Above the lock screen too, so what it uncovers is never someone's saved cards.
    zIndex: 20,
  },
  knot: {
    height: KNOT_WIDTH,
    width: KNOT_WIDTH,
  },
});

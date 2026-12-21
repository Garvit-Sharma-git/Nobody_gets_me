import { StyleSheet, View } from 'react-native';
import Animated, { type SharedValue, useAnimatedStyle } from 'react-native-reanimated';

import { Tile } from '@/presentation/components/tile';
import { useStartCall } from '@/presentation/features/calls/use-start-call';
import { useAmbientLoop } from '@/presentation/hooks/use-ambient-loop';
import { useTheme } from '@/presentation/hooks/use-theme';
import { radius, spacing } from '@/presentation/theme/tokens';

const BAR_HEIGHT = 60;
/** How tall each bar is at rest, and how far along the wave it sits. */
const BARS = [0.35, 0.6, 0.9, 0.55, 0.8, 0.45, 0.3];

function Bar({ rest, index, wave }: { rest: number; index: number; wave: SharedValue<number> }) {
  const { colors } = useTheme();
  const style = useAnimatedStyle(() => ({
    transform: [{ scaleY: rest * (0.65 + 0.35 * Math.cos(wave.get() * Math.PI * 4 + index)) }],
  }));
  return (
    <Animated.View
      style={[
        styles.bar,
        { backgroundColor: index % 2 === 0 ? colors.primary : colors.primaryBright },
        style,
      ]}
    />
  );
}

/** Home's way into a call, for when saying it is easier than typing it. */
export function TalkCard() {
  const startCall = useStartCall();
  const wave = useAmbientLoop(4000);
  return (
    <Tile
      testID="talk-it-out"
      title="Talk it out loud"
      caption="Say it, don’t type it."
      hint="Starts a call"
      background="lavender"
      art={
        <View style={styles.wave}>
          {BARS.map((rest, index) => (
            <Bar key={index} rest={rest} index={index} wave={wave} />
          ))}
        </View>
      }
      onPress={startCall}
    />
  );
}

const styles = StyleSheet.create({
  wave: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: spacing.xs + 2,
  },
  bar: {
    borderRadius: radius.pill,
    height: BAR_HEIGHT,
    width: 7,
  },
});

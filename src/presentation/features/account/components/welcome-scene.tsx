import { useIsFocused } from 'expo-router';
import { useEffect, useRef } from 'react';
import { type LayoutChangeEvent, StyleSheet, View } from 'react-native';
import Animated, {
  cancelAnimation,
  Easing,
  type SharedValue,
  useAnimatedStyle,
  useFrameCallback,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

import { ThemedText } from '@/presentation/components/themed-text';
import { BrainArt } from '@/presentation/features/account/components/brain-art';
import { Stage, useStageHeight } from '@/presentation/features/onboarding/components/stage';
import { useTheme } from '@/presentation/hooks/use-theme';
import type { ColorName } from '@/presentation/theme/colors';
import { motion, radius, spacing } from '@/presentation/theme/tokens';

/** The thoughts that bounce around a confusing moment. */
const THOUGHTS: { text: string; tint: ColorName }[] = [
  { text: 'Why just “k.”?', tint: 'surface' },
  { text: 'They saw it hours ago', tint: 'peach' },
  { text: 'Was that a joke?', tint: 'mint' },
  { text: 'What did that mean?', tint: 'butter' },
  { text: 'Should I say sorry?', tint: 'rose' },
  { text: 'Do they even like me?', tint: 'lavender' },
  { text: 'Is it me?', tint: 'peachSoft' },
];

/** Where each thought starts, as a share of the room, and which way it's heading. */
const STARTS = [
  { x: 0.05, y: 0.06, angle: 0.6 },
  { x: 0.55, y: 0.12, angle: 2.4 },
  { x: 0.2, y: 0.32, angle: -0.9 },
  { x: 0.6, y: 0.42, angle: 3.6 },
  { x: 0.08, y: 0.58, angle: 1.2 },
  { x: 0.45, y: 0.7, angle: -2.2 },
  { x: 0.7, y: 0.84, angle: 4.4 },
];

/** Slow enough to read, quick enough to feel restless. In points a second. */
const SPEED = { min: 26, spread: 16 };

/** The brain in the middle that the thoughts keep flying at. */
const BRAIN_SIZE = 110;
/** How hard the thoughts are drawn toward the brain, in points a second, every second. */
const PULL = 34;

/** How long each pop takes, and the gap before the next one goes. */
export const POP_MS = 300;
const POP_GAP_MS = 70;
/** After the last pop, "Clarity." lands and stays this long before moving on. */
const CLARITY_HOLD_MS = 700;
/** From the tap until the next screen opens. */
export const CLEAR_MS = (THOUGHTS.length - 1) * POP_GAP_MS + POP_MS + CLARITY_HOLD_MS;

type Body = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  /** Each thought keeps its own pace, even as it curves toward the brain. */
  speed: number;
  w: number;
  h: number;
  ready: boolean;
};

/** One thought, placed by the shared bodies, swelling and vanishing when it pops. */
function Thought({
  index,
  text,
  tint,
  bodies,
  popped,
  onSize,
}: {
  index: number;
  text: string;
  tint: ColorName;
  bodies: SharedValue<Body[]>;
  popped: SharedValue<number>;
  onSize: (index: number, event: LayoutChangeEvent) => void;
}) {
  const { colors } = useTheme();
  const style = useAnimatedStyle(() => {
    const body = bodies.get()[index];
    const p = popped.get();
    // It swells a little, then shrinks to nothing as it fades.
    const scale = p < 0.35 ? 1 + (p / 0.35) * 0.22 : 1.22 * (1 - (p - 0.35) / 0.65);
    return {
      opacity: body?.ready ? (p < 0.35 ? 1 : 1 - (p - 0.35) / 0.65) : 0,
      transform: [
        { translateX: body?.x ?? 0 },
        { translateY: body?.y ?? 0 },
        { scale: Math.max(0, scale) },
      ],
    };
  });
  return (
    <Animated.View
      onLayout={(event) => onSize(index, event)}
      style={[
        styles.thought,
        { backgroundColor: colors[tint] },
        tint === 'surface' && styles.reply,
        style,
      ]}>
      <ThemedText variant="label" maxFontSizeMultiplier={1.15} numberOfLines={1}>
        {text}
      </ThemedText>
    </Animated.View>
  );
}

/**
 * The first screen's scene: worries keep flying at a brain in the middle of the panel, bounce
 * off it and each other, and the brain flinches at every hit. When `clearing` turns on, they pop
 * one after another, the brain settles with a soft glow, "Clarity." lands under it, and
 * `onCleared` runs so the next screen can open. With reduced motion nothing moves, and it clears
 * at once.
 */
export function WelcomeScene({
  clearing,
  onCleared,
}: {
  clearing: boolean;
  onCleared: () => void;
}) {
  const { colors } = useTheme();
  const height = useStageHeight();
  const reduceMotion = useReducedMotion();
  const focused = useIsFocused();
  const room = useSharedValue({ w: 0, h: 0 });
  const bodies = useSharedValue<Body[]>(
    THOUGHTS.map((_, index) => {
      const speed = SPEED.min + ((index * 7) % 5) * (SPEED.spread / 4);
      const { angle } = STARTS[index];
      return {
        x: 0,
        y: 0,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        speed,
        w: 0,
        h: 0,
        ready: false,
      };
    }),
  );
  const pops = [
    useSharedValue(0),
    useSharedValue(0),
    useSharedValue(0),
    useSharedValue(0),
    useSharedValue(0),
    useSharedValue(0),
    useSharedValue(0),
  ];
  const clarity = useSharedValue(0);
  /** A hit makes the brain squeeze its eyes shut, and vibrate. */
  const hit = useSharedValue(0);
  const shake = useSharedValue(0);
  /** A slow breath in and out while nothing is hitting it. */
  const breath = useSharedValue(0);

  // Each thought drifts and bounces off the edges. Placed once the room and its size are known.
  const frame = useFrameCallback((info) => {
    const { w, h } = room.get();
    if (w === 0) {
      return;
    }
    const dt = Math.min(0.05, (info.timeSincePreviousFrame ?? 16) / 1000);
    bodies.modify((list) => {
      'worklet';
      for (let index = 0; index < list.length; index++) {
        const body = list[index];
        if (body.w === 0) {
          continue;
        }
        const maxX = Math.max(0, w - body.w);
        const maxY = Math.max(0, h - body.h);
        if (!body.ready) {
          body.x = STARTS[index].x * maxX;
          body.y = STARTS[index].y * maxY;
          body.ready = true;
          continue;
        }
        if (reduceMotion) {
          continue;
        }
        // Drawn toward the brain, at the same pace, so the thoughts keep flying at it.
        const cx = w / 2;
        const cy = h / 2;
        const towardX = cx - (body.x + body.w / 2);
        const towardY = cy - (body.y + body.h / 2);
        const away = Math.max(1, Math.sqrt(towardX * towardX + towardY * towardY));
        body.vx += (towardX / away) * PULL * dt;
        body.vy += (towardY / away) * PULL * dt;
        const pace = Math.max(1, Math.sqrt(body.vx * body.vx + body.vy * body.vy));
        body.vx = (body.vx / pace) * body.speed;
        body.vy = (body.vy / pace) * body.speed;

        body.x += body.vx * dt;
        body.y += body.vy * dt;

        // A thought that reaches the brain bounces off it, and the brain flinches.
        const nearestX = Math.min(Math.max(cx, body.x), body.x + body.w);
        const nearestY = Math.min(Math.max(cy, body.y), body.y + body.h);
        let nx = nearestX - cx;
        let ny = nearestY - cy;
        let gap = Math.sqrt(nx * nx + ny * ny);
        const reach = BRAIN_SIZE / 2;
        if (gap < reach) {
          if (gap === 0) {
            nx = -towardX;
            ny = -towardY;
            gap = away;
          }
          nx /= gap;
          ny /= gap;
          const depth = reach - Math.min(gap, reach);
          body.x += nx * depth;
          body.y += ny * depth;
          const inward = body.vx * nx + body.vy * ny;
          if (inward < 0) {
            body.vx -= 2 * inward * nx;
            body.vy -= 2 * inward * ny;
            if (hit.get() < 0.3) {
              hit.set(
                withSequence(
                  withTiming(1, { duration: 80 }),
                  withDelay(160, withTiming(0, { duration: 320, easing: Easing.out(Easing.quad) })),
                ),
              );
              // A quick buzz from side to side that dies away.
              shake.set(
                withSequence(
                  withTiming(-1, { duration: 35 }),
                  withTiming(1, { duration: 35 }),
                  withTiming(-0.8, { duration: 35 }),
                  withTiming(0.8, { duration: 35 }),
                  withTiming(-0.5, { duration: 35 }),
                  withTiming(0.5, { duration: 35 }),
                  withTiming(0, { duration: 35 }),
                ),
              );
            }
          }
        }
        if (body.x < 0 || body.x > maxX) {
          body.vx = -body.vx;
          body.x = Math.min(maxX, Math.max(0, body.x));
        }
        if (body.y < 0 || body.y > maxY) {
          body.vy = -body.vy;
          body.y = Math.min(maxY, Math.max(0, body.y));
        }
      }
      // Thoughts bump off each other too, so none hides another for long.
      for (let i = 0; i < list.length; i++) {
        for (let j = i + 1; j < list.length; j++) {
          const a = list[i];
          const b = list[j];
          if (!a.ready || !b.ready) {
            continue;
          }
          const overlapX = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x);
          const overlapY = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
          if (overlapX <= 0 || overlapY <= 0) {
            continue;
          }
          // Apart along the shallower side, and trade speeds on it if they're closing in.
          if (overlapX < overlapY) {
            const side = a.x + a.w / 2 < b.x + b.w / 2 ? -1 : 1;
            a.x += (side * overlapX) / 2;
            b.x -= (side * overlapX) / 2;
            if ((a.vx - b.vx) * side < 0) {
              const swap = a.vx;
              a.vx = b.vx;
              b.vx = swap;
            }
          } else {
            const side = a.y + a.h / 2 < b.y + b.h / 2 ? -1 : 1;
            a.y += (side * overlapY) / 2;
            b.y -= (side * overlapY) / 2;
            if ((a.vy - b.vy) * side < 0) {
              const swap = a.vy;
              a.vy = b.vy;
              b.vy = swap;
            }
          }
        }
      }
      // Pushed apart near an edge, a thought is kept inside the panel.
      for (let index = 0; index < list.length; index++) {
        const body = list[index];
        body.x = Math.min(Math.max(0, w - body.w), Math.max(0, body.x));
        body.y = Math.min(Math.max(0, h - body.h), Math.max(0, body.y));
      }
      return list;
    });
  }, false);

  // Moving only while this screen is in view, and never after the thoughts have popped.
  useEffect(() => {
    frame.setActive(focused && !clearing);
  }, [clearing, focused, frame]);

  useEffect(() => {
    if (!focused || reduceMotion) {
      cancelAnimation(breath);
      return;
    }
    breath.set(
      withRepeat(withTiming(1, { duration: 1800, easing: Easing.inOut(Easing.sin) }), -1, true),
    );
    return () => cancelAnimation(breath);
  }, [breath, focused, reduceMotion]);

  // The latest callback, so a new one never restarts the pops.
  const cleared = useRef(onCleared);
  useEffect(() => {
    cleared.current = onCleared;
  }, [onCleared]);

  useEffect(() => {
    // Coming back to the screen brings the thoughts back.
    if (!clearing) {
      clarity.set(0);
      pops.forEach((pop) => pop.set(0));
      return;
    }
    if (reduceMotion) {
      cleared.current();
      return;
    }
    pops.forEach((pop, index) =>
      pop.set(
        withDelay(
          index * POP_GAP_MS,
          withTiming(1, { duration: POP_MS, easing: Easing.out(Easing.quad) }),
        ),
      ),
    );
    clarity.set(
      withDelay((THOUGHTS.length - 1) * POP_GAP_MS + POP_MS * 0.6, withSpring(1, motion.pop)),
    );
    const timer = setTimeout(() => cleared.current(), CLEAR_MS);
    return () => clearTimeout(timer);
    // The pop values are made once, in a fixed order.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clearing, clarity, reduceMotion]);

  const clarityStyle = useAnimatedStyle(() => ({
    opacity: Math.min(1, clarity.get() * 1.4),
    transform: [{ translateY: (1 - clarity.get()) * 10 }],
  }));
  // Breathing, buzzing at each hit, and calm and a little bigger once the thoughts are gone.
  const brainStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: shake.get() * 5 },
      { rotate: `${shake.get() * 5}deg` },
      { scale: 1 + breath.get() * 0.035 - hit.get() * 0.06 + clarity.get() * 0.1 },
    ],
  }));
  const haloStyle = useAnimatedStyle(() => ({
    opacity: clarity.get() * 0.9,
    transform: [{ scale: 0.8 + clarity.get() * 0.5 }],
  }));

  return (
    <Stage
      testID="welcome-scene"
      accessible
      accessibilityRole="image"
      accessibilityLabel={`A brain, with thoughts flying at it: ${THOUGHTS.map(({ text }) => text).join(' ')}`}
      style={{ height }}>
      <View
        pointerEvents="none"
        onLayout={(event) => {
          const { width, height: h } = event.nativeEvent.layout;
          room.set({ w: width, h });
        }}
        style={styles.room}>
        <View style={styles.brainSpot}>
          <Animated.View style={[styles.halo, { backgroundColor: colors.mint }, haloStyle]} />
          <Animated.View style={brainStyle}>
            <BrainArt size={BRAIN_SIZE * 1.25} hit={hit} moving={focused && !clearing} />
          </Animated.View>
        </View>
        {THOUGHTS.map((thought, index) => (
          <Thought
            key={thought.text}
            index={index}
            {...thought}
            bodies={bodies}
            popped={pops[index]}
            onSize={(at, event) => {
              const { width, height: h } = event.nativeEvent.layout;
              bodies.modify((list) => {
                'worklet';
                list[at].w = width;
                list[at].h = h;
                return list;
              });
            }}
          />
        ))}
      </View>

      <Animated.View pointerEvents="none" style={[styles.clarity, clarityStyle]}>
        <ThemedText variant="display" color="onStage">
          Clarity.
        </ThemedText>
      </Animated.View>
    </Stage>
  );
}

const styles = StyleSheet.create({
  room: {
    bottom: spacing.md,
    left: spacing.md,
    position: 'absolute',
    right: spacing.md,
    top: spacing.md,
  },
  thought: {
    borderRadius: radius.lg,
    left: 0,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    position: 'absolute',
    top: 0,
  },
  // The first thought looks like a reply in a chat.
  reply: {
    borderBottomLeftRadius: spacing.xs,
  },
  // Just under the brain, which sits in the middle of the scene.
  clarity: {
    alignItems: 'center',
    left: 0,
    // Clear of the glow, which grows to 1.3 times the brain.
    marginTop: BRAIN_SIZE * 0.65 + spacing.sm,
    position: 'absolute',
    right: 0,
    top: '50%',
  },
  brainSpot: {
    alignItems: 'center',
    height: BRAIN_SIZE,
    justifyContent: 'center',
    left: '50%',
    marginLeft: -BRAIN_SIZE / 2,
    marginTop: -BRAIN_SIZE / 2,
    position: 'absolute',
    top: '50%',
    width: BRAIN_SIZE,
  },
  halo: {
    borderRadius: radius.pill,
    height: BRAIN_SIZE,
    position: 'absolute',
    width: BRAIN_SIZE,
  },
});

import { BottomTabBarHeightCallbackContext, type BottomTabBarProps } from 'expo-router/js-tabs';
import { useContext, useEffect } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, {
  interpolate,
  type SharedValue,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';

import { Icon, type IconName } from '@/presentation/components/icon';
import { PressableScale } from '@/presentation/components/pressable-scale';
import { ScrollEdgeFade } from '@/presentation/components/scroll-edge-fade';
import { ThemedText } from '@/presentation/components/themed-text';
import { useKeyboardVisible } from '@/presentation/hooks/use-keyboard-visible';
import { useTheme } from '@/presentation/hooks/use-theme';
import { maxContentWidth, motion, radius, spacing } from '@/presentation/theme/tokens';

const ICONS: Record<string, { selected: IconName; idle: IconName }> = {
  index: { selected: 'home', idle: 'home-outline' },
  chat: { selected: 'chatbubbles', idle: 'chatbubbles-outline' },
  history: { selected: 'time', idle: 'time-outline' },
  settings: { selected: 'settings', idle: 'settings-outline' },
};

const CAPSULE_HEIGHT = 64;
const ICON_SIZE = 24;
const LABEL_HEIGHT = 20;
const CAPSULE_PADDING = spacing.xs + 2;

/** On the Chat tab the bar shrinks to a small pill of icons, so the conversation has the room. */
const COMPACT_ROUTES = new Set(['chat']);
const COMPACT_HEIGHT = 48;
const COMPACT_ICON_SIZE = 20;
const COMPACT_CELL_WIDTH = 64;

function TabItem({
  label,
  icon,
  selected,
  compact,
  compactness,
  testID,
  onPress,
  onLongPress,
}: {
  label: string;
  icon: { selected: IconName; idle: IconName };
  selected: boolean;
  /** Icons only: the label fades away, but screen readers still hear it. */
  compact: boolean;
  /** 0 for the full bar, 1 for the compact one, animating between them. */
  compactness: SharedValue<number>;
  testID?: string;
  onPress: () => void;
  onLongPress: () => void;
}) {
  const { colors } = useTheme();
  const reduceMotion = useReducedMotion();
  const shown = useSharedValue(selected ? 1 : 0);

  // The highlight grows in behind the chosen tab and fades out of the old one.
  useEffect(() => {
    const target = selected ? 1 : 0;
    shown.set(reduceMotion ? target : withSpring(target, motion.spring));
  }, [shown, selected, reduceMotion]);

  const highlightStyle = useAnimatedStyle(() => ({
    opacity: shown.get(),
    transform: [{ scaleX: 0.6 + shown.get() * 0.4 }, { scaleY: 0.85 + shown.get() * 0.15 }],
  }));
  const iconStyle = useAnimatedStyle(() => ({
    transform: [
      { scale: interpolate(compactness.get(), [0, 1], [1, COMPACT_ICON_SIZE / ICON_SIZE]) },
    ],
  }));
  const labelStyle = useAnimatedStyle(() => ({
    marginTop: interpolate(compactness.get(), [0, 1], [2, 0]),
    maxHeight: interpolate(compactness.get(), [0, 1], [LABEL_HEIGHT, 0]),
    opacity: 1 - compactness.get(),
  }));

  return (
    <PressableScale
      testID={testID}
      accessibilityRole="tab"
      accessibilityLabel={label}
      accessibilityState={{ selected }}
      pressedScale={0.92}
      onPress={onPress}
      onLongPress={onLongPress}
      style={styles.cell}>
      <Animated.View
        pointerEvents="none"
        style={[styles.highlight, { backgroundColor: colors.primarySoft }, highlightStyle]}
      />
      {/* A fixed box, because icon glyphs render taller than their size on some platforms. */}
      <Animated.View style={[styles.iconBox, iconStyle]}>
        <Icon
          name={selected ? icon.selected : icon.idle}
          size={ICON_SIZE}
          color={selected ? 'primary' : 'textMuted'}
        />
      </Animated.View>
      <Animated.View
        accessibilityElementsHidden={compact}
        importantForAccessibility={compact ? 'no-hide-descendants' : 'auto'}
        style={[styles.label, labelStyle]}>
        <ThemedText
          variant="overline"
          color={selected ? 'primary' : 'textMuted'}
          numberOfLines={1}
          maxFontSizeMultiplier={1.2}>
          {label}
        </ThemedText>
      </Animated.View>
    </PressableScale>
  );
}

/**
 * The bottom bar: a floating capsule that content scrolls softly beneath. The chosen tab gets
 * a filled icon on a soft highlight, so it reads at a glance without relying on colour alone.
 * On the Chat tab it settles into a smaller pill of icons, and grows back on the others.
 */
export function TabBar({ state, descriptors, emitter, navigateToTab, insets }: BottomTabBarProps) {
  const { colors } = useTheme();
  // Screens read the bar's height to leave room for it at the end of their content.
  const reportHeight = useContext(BottomTabBarHeightCallbackContext);
  const keyboardVisible = useKeyboardVisible();
  const reduceMotion = useReducedMotion();
  const { width: windowWidth } = useWindowDimensions();
  const bottom = Math.max(insets.bottom, spacing.sm + spacing.xs);
  const compact = COMPACT_ROUTES.has(state.routes[state.index]?.name ?? '');
  const capsuleHeight = compact ? COMPACT_HEIGHT : CAPSULE_HEIGHT;
  const barHeight = spacing.md + capsuleHeight + bottom;
  const fullWidth = Math.min(windowWidth - spacing.md * 2, maxContentWidth);
  const compactWidth = state.routes.length * COMPACT_CELL_WIDTH + CAPSULE_PADDING * 2;
  const compactness = useSharedValue(compact ? 1 : 0);

  useEffect(() => {
    const target = compact ? 1 : 0;
    compactness.set(reduceMotion ? target : withSpring(target, motion.spring));
  }, [compactness, compact, reduceMotion]);

  // The height the bar settles at, so a screen's footer moves once, not on every frame.
  useEffect(() => {
    reportHeight?.(barHeight);
  }, [reportHeight, barHeight]);

  const capsuleStyle = useAnimatedStyle(() => ({
    height: interpolate(compactness.get(), [0, 1], [CAPSULE_HEIGHT, COMPACT_HEIGHT]),
    width: interpolate(compactness.get(), [0, 1], [fullWidth, compactWidth]),
  }));

  // Out of the way while typing, so the keyboard and a composer have the room.
  if (keyboardVisible) {
    return null;
  }

  return (
    <View pointerEvents="box-none" style={[styles.container, { paddingBottom: bottom }]}>
      <ScrollEdgeFade height={barHeight} />
      <Animated.View
        accessibilityRole="tablist"
        style={[
          styles.capsule,
          {
            backgroundColor: colors.surface,
            borderColor: colors.border,
            boxShadow: `0 12px 32px ${colors.shadowFloat}, 0 2px 6px ${colors.shadow}`,
          },
          capsuleStyle,
        ]}>
        {state.routes.map((route) => {
          const selected = state.routes[state.index]?.key === route.key;
          const { options } = descriptors[route.key];
          return (
            <TabItem
              key={route.key}
              label={options.title ?? route.name}
              icon={ICONS[route.name] ?? { selected: 'ellipse', idle: 'ellipse-outline' }}
              selected={selected}
              compact={compact}
              compactness={compactness}
              testID={options.tabBarButtonTestID}
              onPress={() => {
                const event = emitter.emit({
                  type: 'tabPress',
                  target: route.key,
                  canPreventDefault: true,
                });
                if (!selected && !event.defaultPrevented) {
                  navigateToTab(route.key);
                }
              }}
              onLongPress={() => emitter.emit({ type: 'tabLongPress', target: route.key })}
            />
          );
        })}
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    bottom: 0,
    left: 0,
    paddingHorizontal: spacing.md,
    paddingTop: spacing.md,
    position: 'absolute',
    right: 0,
  },
  capsule: {
    alignSelf: 'center',
    borderRadius: radius.pill,
    borderWidth: StyleSheet.hairlineWidth,
    flexDirection: 'row',
    paddingHorizontal: CAPSULE_PADDING,
  },
  cell: {
    alignItems: 'center',
    flex: 1,
    justifyContent: 'center',
  },
  label: {
    overflow: 'hidden',
  },
  iconBox: {
    alignItems: 'center',
    height: ICON_SIZE,
    justifyContent: 'center',
    overflow: 'visible',
    width: ICON_SIZE + 8,
  },
  highlight: {
    borderRadius: radius.lg,
    bottom: 6,
    left: 2,
    position: 'absolute',
    right: 2,
    top: 6,
  },
});

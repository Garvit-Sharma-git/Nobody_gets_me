import { BottomTabBarHeightCallbackContext, type BottomTabBarProps } from 'expo-router/js-tabs';
import { useContext, useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';

import { Icon, type IconName } from '@/components/icon';
import { PressableScale } from '@/components/pressable-scale';
import { ScrollEdgeFade } from '@/components/scroll-edge-fade';
import { ThemedText } from '@/components/themed-text';
import { useKeyboardVisible } from '@/hooks/use-keyboard-visible';
import { useTheme } from '@/hooks/use-theme';
import { maxContentWidth, motion, radius, spacing } from '@/theme/tokens';

const ICONS: Record<string, { selected: IconName; idle: IconName }> = {
  index: { selected: 'home', idle: 'home-outline' },
  chat: { selected: 'chatbubbles', idle: 'chatbubbles-outline' },
  history: { selected: 'time', idle: 'time-outline' },
};

const CAPSULE_HEIGHT = 64;
const ICON_SIZE = 24;

function TabItem({
  label,
  icon,
  selected,
  testID,
  onPress,
  onLongPress,
}: {
  label: string;
  icon: { selected: IconName; idle: IconName };
  selected: boolean;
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
      <View style={styles.iconBox}>
        <Icon
          name={selected ? icon.selected : icon.idle}
          size={ICON_SIZE}
          color={selected ? 'primary' : 'textMuted'}
        />
      </View>
      <ThemedText
        variant="overline"
        color={selected ? 'primary' : 'textMuted'}
        numberOfLines={1}
        maxFontSizeMultiplier={1.2}>
        {label}
      </ThemedText>
    </PressableScale>
  );
}

/**
 * The bottom bar: a floating capsule that content scrolls softly beneath. The chosen tab gets
 * a filled icon on a soft highlight, so it reads at a glance without relying on colour alone.
 */
export function TabBar({ state, descriptors, emitter, navigateToTab, insets }: BottomTabBarProps) {
  const { colors } = useTheme();
  // Screens read the bar's height to leave room for it at the end of their content.
  const reportHeight = useContext(BottomTabBarHeightCallbackContext);
  const keyboardVisible = useKeyboardVisible();
  const bottom = Math.max(insets.bottom, spacing.sm + spacing.xs);

  // Out of the way while typing, so the keyboard and a composer have the room.
  if (keyboardVisible) {
    return null;
  }

  return (
    <View
      pointerEvents="box-none"
      onLayout={(event) => reportHeight?.(event.nativeEvent.layout.height)}
      style={[styles.container, { paddingBottom: bottom }]}>
      <ScrollEdgeFade height={CAPSULE_HEIGHT + bottom + spacing.md} />
      <View
        accessibilityRole="tablist"
        style={[
          styles.capsule,
          {
            backgroundColor: colors.surface,
            borderColor: colors.border,
            boxShadow: `0 12px 32px ${colors.shadowFloat}, 0 2px 6px ${colors.shadow}`,
          },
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
      </View>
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
    height: CAPSULE_HEIGHT,
    maxWidth: maxContentWidth,
    paddingHorizontal: spacing.xs + 2,
    width: '100%',
  },
  cell: {
    alignItems: 'center',
    flex: 1,
    gap: 2,
    justifyContent: 'center',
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

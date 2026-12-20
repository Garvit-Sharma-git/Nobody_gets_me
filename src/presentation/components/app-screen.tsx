import { BottomTabBarHeightContext } from 'expo-router/js-tabs';
import { useContext, type ReactNode } from 'react';
import { KeyboardAvoidingView, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AmbientBackground } from '@/presentation/components/ambient-background';
import { ScrollEdgeFade } from '@/presentation/components/scroll-edge-fade';
import { TopBar } from '@/presentation/components/top-bar';
import { useKeyboardVisible } from '@/presentation/hooks/use-keyboard-visible';
import { useTheme } from '@/presentation/hooks/use-theme';
import { maxContentWidth, spacing } from '@/presentation/theme/tokens';

type AppScreenProps = {
  children: ReactNode;
  left?: ReactNode;
  center?: ReactNode;
  /** The top-right action, such as the call button on the tabs. */
  right?: ReactNode;
  footer?: ReactNode;
  /** Full-screen layer above everything, such as a celebration. */
  overlay?: ReactNode;
  /** Vertically centre short content. */
  centered?: boolean;
  /** Soft pastel glows behind the screen. */
  ambient?: boolean;
  /** Keep the footer and inputs above the keyboard. */
  keyboard?: boolean;
  /** Set false when the screen manages its own scrolling, like a chat. */
  scroll?: boolean;
  /**
   * A tab's main screen. The floating tab bar covers the bottom of the screen and looks after
   * the bottom safe area, so content gets room to scroll clear of it.
   */
  tab?: boolean;
};

/**
 * The frame for every full screen. The same questions are always answered in the same places:
 * how do I go back (top left), what else can I do here (top right), and what's the main action
 * (bottom, within thumb reach).
 */
export function AppScreen({
  children,
  left,
  center,
  right,
  footer,
  overlay,
  centered = false,
  ambient = true,
  keyboard = false,
  scroll = true,
  tab = false,
}: AppScreenProps) {
  const { colors } = useTheme();
  const tabBarHeight = useContext(BottomTabBarHeightContext) ?? 0;
  const keyboardVisible = useKeyboardVisible();
  // On a tab, the floating bar covers the bottom: content scrolls clear of it, and a footer, such
  // as the chat's composer, sits just above it, tucked into the bar's own top margin so the two
  // read as one. The bar steps aside while the keyboard is up.
  const clearTabBar = tab && !footer ? { paddingBottom: tabBarHeight + spacing.md } : null;
  const footerClearance =
    tab && footer && !keyboardVisible ? { paddingBottom: tabBarHeight - spacing.sm } : null;

  const body = scroll ? (
    <View style={styles.flex}>
      <ScrollView
        contentContainerStyle={[styles.content, centered && styles.contentCentered, clearTabBar]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}>
        <View style={styles.column}>{children}</View>
      </ScrollView>
      {footer ? <ScrollEdgeFade /> : null}
    </View>
  ) : (
    <View style={[styles.flex, clearTabBar]}>{children}</View>
  );

  const inner = (
    <>
      <TopBar left={left} center={center} right={right} />
      {body}
      {footer ? (
        <View style={[styles.footer, footerClearance]}>
          <View style={[styles.column, styles.footerColumn]}>{footer}</View>
        </View>
      ) : null}
    </>
  );

  return (
    <SafeAreaView
      edges={tab ? ['top', 'left', 'right'] : undefined}
      style={[styles.flex, { backgroundColor: colors.background }]}>
      {ambient ? <AmbientBackground /> : null}
      {keyboard ? (
        <KeyboardAvoidingView behavior="padding" style={styles.flex}>
          {inner}
        </KeyboardAvoidingView>
      ) : (
        inner
      )}
      {overlay}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  content: {
    flexGrow: 1,
    paddingBottom: spacing.xl,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
  },
  contentCentered: {
    justifyContent: 'center',
  },
  column: {
    alignSelf: 'center',
    gap: spacing.lg,
    maxWidth: maxContentWidth,
    width: '100%',
  },
  footer: {
    paddingBottom: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
  },
  footerColumn: {
    gap: spacing.sm,
  },
});

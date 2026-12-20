import { useRouter } from 'expo-router';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { PRIVACY_NOTICE } from '@/domain/privacy/notice';
import { Icon } from '@/presentation/components/icon';
import { PressableScale } from '@/presentation/components/pressable-scale';
import { ThemedText } from '@/presentation/components/themed-text';
import { useTheme } from '@/presentation/hooks/use-theme';
import { maxContentWidth, radius, spacing } from '@/presentation/theme/tokens';

export default function PrivacyNoticeScreen() {
  const router = useRouter();
  const { colors } = useTheme();

  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: colors.background }]}>
      <View style={styles.topBar}>
        <PressableScale
          accessibilityRole="button"
          accessibilityLabel="Close"
          hitSlop={8}
          pressedScale={0.9}
          onPress={() => router.back()}
          style={[styles.close, { backgroundColor: colors.surfaceMuted }]}>
          <Icon name="close" size={22} />
        </PressableScale>
      </View>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.column}>
          <ThemedText variant="title" accessibilityRole="header">
            Privacy notice
          </ThemedText>
          {__DEV__ ? (
            <View style={[styles.draft, { backgroundColor: colors.surfaceMuted }]}>
              <ThemedText variant="caption" color="textMuted">
                Draft for legal review. Not final.
              </ThemedText>
            </View>
          ) : null}
          {PRIVACY_NOTICE.map((section) => (
            <View key={section.title} style={styles.section}>
              <ThemedText variant="heading" accessibilityRole="header">
                {section.title}
              </ThemedText>
              {section.paragraphs.map((paragraph) => (
                <ThemedText key={paragraph} color="textMuted">
                  {paragraph}
                </ThemedText>
              ))}
            </View>
          ))}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  topBar: {
    alignItems: 'flex-end',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  close: {
    alignItems: 'center',
    borderRadius: radius.pill,
    height: 40,
    justifyContent: 'center',
    width: 40,
  },
  content: {
    paddingBottom: spacing.xxl,
    paddingHorizontal: spacing.lg,
  },
  column: {
    alignSelf: 'center',
    gap: spacing.lg,
    maxWidth: maxContentWidth,
    width: '100%',
  },
  draft: {
    alignSelf: 'flex-start',
    borderRadius: radius.sm,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
  },
  section: {
    gap: spacing.sm,
  },
});

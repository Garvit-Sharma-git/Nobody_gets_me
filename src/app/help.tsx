import { useRouter } from 'expo-router';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { localHelp } from '@/composition/device';
import { needsEmergencyNote } from '@/domain/safety/helplines';
import { Icon } from '@/presentation/components/icon';
import { PressableScale } from '@/presentation/components/pressable-scale';
import { ThemedText } from '@/presentation/components/themed-text';
import { HelplineList } from '@/presentation/features/safety/helpline-list';
import { useTheme } from '@/presentation/hooks/use-theme';
import { maxContentWidth, radius, spacing } from '@/presentation/theme/tokens';

/** Reachable from every screen, never behind a paywall. The lines match the phone's region. */
export default function HelpScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const help = localHelp();
  const abuseLines = help.abuse.filter((line) => !help.crisis.includes(line));

  return (
    <SafeAreaView edges={['bottom']} style={[styles.sheet, { backgroundColor: colors.background }]}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.column}>
          <View style={styles.header}>
            <ThemedText variant="title" accessibilityRole="header" style={styles.title}>
              You’re not alone
            </ThemedText>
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
          <ThemedText color="textMuted">Free, confidential help, any time:</ThemedText>
          <HelplineList helplines={help.crisis} />
          {needsEmergencyNote(help, help.crisis) ? (
            <ThemedText variant="caption" color="textMuted">
              {help.emergency}
            </ThemedText>
          ) : null}
          {abuseLines.length > 0 ? (
            <>
              <ThemedText variant="heading" accessibilityRole="header">
                If someone is hurting or controlling you
              </ThemedText>
              <HelplineList helplines={abuseLines} />
            </>
          ) : null}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  sheet: {
    flex: 1,
  },
  content: {
    padding: spacing.lg,
  },
  column: {
    alignSelf: 'center',
    gap: spacing.md,
    maxWidth: maxContentWidth,
    width: '100%',
  },
  header: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: spacing.md,
  },
  title: {
    flex: 1,
  },
  close: {
    alignItems: 'center',
    borderRadius: radius.pill,
    height: 40,
    justifyContent: 'center',
    width: 40,
  },
});

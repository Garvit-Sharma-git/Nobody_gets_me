import { useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { AppScreen } from '@/components/app-screen';
import { Button } from '@/components/button';
import { FadeIn } from '@/components/fade-in';
import { ThemedText } from '@/components/themed-text';
import { CloseFlowButton } from '@/features/reflect/components/close-flow-button';
import { HelplineList } from '@/features/safety/helpline-list';
import { localHelp, needsEmergencyNote } from '@/features/safety/helplines';
import { spacing } from '@/theme/tokens';

/**
 * Shown instead of any analysis when what someone wrote suggests they may not be safe. Free,
 * never behind a paywall, and nothing is sent to the AI.
 */
export default function SupportScreen() {
  const router = useRouter();
  const help = localHelp();

  return (
    <AppScreen
      ambient={false}
      left={<CloseFlowButton confirm={false} />}
      footer={
        <>
          <Button
            testID="support-home"
            variant="secondary"
            label="Back to Home"
            onPress={() => router.dismissTo('/')}
          />
          <Button
            testID="support-edit"
            variant="quiet"
            label="Go back and edit what I wrote"
            onPress={() => router.back()}
          />
        </>
      }>
      <FadeIn order={0} style={styles.header}>
        <ThemedText variant="title" accessibilityRole="header">
          You deserve support right now
        </ThemedText>
        <ThemedText color="textMuted">
          It sounds like things are really heavy. This app can’t help in an emergency, but these
          people can, any time, for free:
        </ThemedText>
      </FadeIn>
      <FadeIn order={1}>
        <HelplineList helplines={help.crisis} />
      </FadeIn>
      {needsEmergencyNote(help, help.crisis) ? (
        <View>
          <ThemedText variant="caption" color="textMuted">
            {help.emergency}
          </ThemedText>
        </View>
      ) : null}
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  header: {
    gap: spacing.sm,
  },
});

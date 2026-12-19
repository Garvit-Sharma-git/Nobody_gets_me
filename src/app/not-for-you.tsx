import { StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { FadeIn } from '@/components/fade-in';
import { Icon } from '@/components/icon';
import { ThemedText } from '@/components/themed-text';
import { OnboardingScreen } from '@/features/onboarding/components/onboarding-screen';
import { useOnboardingStore } from '@/features/onboarding/store';
import { HelplineList } from '@/features/safety/helpline-list';
import { localHelp } from '@/features/safety/helplines';
import { useTheme } from '@/hooks/use-theme';
import { radius, spacing } from '@/theme/tokens';

/**
 * Shown to anyone under 18. Kind, with real places to turn, and no way to argue past it. Only a
 * development build can start onboarding again, so testing this path never locks anyone out.
 */
export default function NotForYouScreen() {
  const { colors } = useTheme();
  const help = localHelp();
  return (
    <OnboardingScreen
      step={null}
      showBack={false}
      footer={
        __DEV__ ? (
          <Button
            testID="dev-restart-onboarding"
            variant="quiet"
            label="Developer: restart onboarding"
            onPress={() => useOnboardingStore.getState().reset()}
          />
        ) : null
      }>
      <FadeIn order={0}>
        <View style={[styles.badge, { backgroundColor: colors.roseSoft }]}>
          <Icon name="heart-outline" size={28} color="primary" />
        </View>
      </FadeIn>
      <FadeIn order={1} style={styles.intro}>
        <ThemedText variant="title" accessibilityRole="header">
          Come back at 18
        </ThemedText>
        <ThemedText color="textMuted">Want to talk to someone now? It’s free:</ThemedText>
      </FadeIn>
      <FadeIn order={2}>
        <HelplineList helplines={help.youth} />
      </FadeIn>
    </OnboardingScreen>
  );
}

const styles = StyleSheet.create({
  badge: {
    alignItems: 'center',
    borderRadius: radius.pill,
    height: 64,
    justifyContent: 'center',
    width: 64,
  },
  intro: {
    gap: spacing.xs,
  },
});

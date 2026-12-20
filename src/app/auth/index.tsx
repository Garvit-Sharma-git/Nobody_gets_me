import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button } from '@/presentation/components/button';
import { AppScreen } from '@/presentation/components/app-screen';
import { FadeIn } from '@/presentation/components/fade-in';
import { ThemedText } from '@/presentation/components/themed-text';
import { WelcomeScene } from '@/presentation/features/account/components/welcome-scene';
import { spacing } from '@/presentation/theme/tokens';

type Next = '/auth/age' | '/auth/log-in';

/**
 * The very first screen: worries bouncing around, then create an account or log in. Either
 * button pops the worries into "Clarity." before the next screen opens.
 */
export default function AuthWelcomeScreen() {
  const router = useRouter();
  const [next, setNext] = useState<Next | null>(null);

  // Back on this screen, the thoughts come back and the buttons work again.
  useFocusEffect(useCallback(() => setNext(null), []));

  const onCleared = useCallback(() => {
    if (next) {
      router.push(next);
    }
  }, [next, router]);

  // A second tap while the thoughts pop changes nothing.
  const go = (to: Next) => {
    if (!next) {
      setNext(to);
    }
  };

  return (
    <AppScreen
      centered
      footer={
        <View style={styles.footer}>
          <Button
            testID="auth-create"
            label="Create an account"
            haptic="confirm"
            disabled={next !== null}
            onPress={() => go('/auth/age')}
          />
          <Button
            testID="auth-log-in"
            variant="secondary"
            label="I already have an account"
            disabled={next !== null}
            onPress={() => go('/auth/log-in')}
          />
        </View>
      }>
      <WelcomeScene clearing={next !== null} onCleared={onCleared} />
      <FadeIn order={1} style={styles.name}>
        <ThemedText variant="title" accessibilityRole="header">
          Nobody Gets Me
        </ThemedText>
        <ThemedText color="textMuted">Clarity before you react.</ThemedText>
      </FadeIn>
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  name: {
    gap: spacing.xs,
  },
  footer: {
    gap: spacing.sm,
  },
});

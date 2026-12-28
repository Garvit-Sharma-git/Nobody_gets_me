import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { accountDeletion } from '@/composition/auth';
import { AppScreen } from '@/presentation/components/app-screen';
import { Button } from '@/presentation/components/button';
import { FadeIn } from '@/presentation/components/fade-in';
import { ThemedText } from '@/presentation/components/themed-text';
import { UntangleMark } from '@/presentation/components/untangle-mark';
import { DeletedNote } from '@/presentation/features/account/components/deleted-note';
import { WelcomeScene } from '@/presentation/features/account/components/welcome-scene';
import { useTheme } from '@/presentation/hooks/use-theme';
import { radius, spacing } from '@/presentation/theme/tokens';

/** The brand line and the two-line headline, beyond what a scene's screen usually holds. */
const ROOM_BESIDES_SCENE = 100;

/**
 * The very first screen: three worries circling a confusing moment, and the promise to figure out
 * what actually happened. "Let's untangle it" pops them into "Clarity." before the age step opens;
 * logging in goes straight there, without the wait.
 */
export default function AuthWelcomeScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const [clearing, setClearing] = useState(false);

  // Back on this screen, the thoughts come back and the buttons work again.
  useFocusEffect(
    useCallback(() => {
      setClearing(false);
      return accountDeletion.seen;
    }, []),
  );

  const onCleared = useCallback(() => {
    router.push('/auth/age');
  }, [router]);

  return (
    <AppScreen
      centered
      footer={
        <View style={styles.footer}>
          <DeletedNote />
          <Button
            testID="auth-create"
            label="Let’s untangle it"
            haptic="confirm"
            disabled={clearing}
            // A second tap while the thoughts pop changes nothing.
            onPress={() => setClearing(true)}
          />
          <Button
            testID="auth-log-in"
            variant="quiet"
            label="Already have an account? Log in"
            disabled={clearing}
            onPress={() => router.push('/auth/log-in')}
          />
        </View>
      }>
      <FadeIn order={0} style={styles.brand}>
        <View style={[styles.mark, { backgroundColor: colors.primary }]}>
          <UntangleMark size={16} />
        </View>
        <ThemedText variant="label" color="primary">
          Nobody Gets Me
        </ThemedText>
      </FadeIn>
      <WelcomeScene clearing={clearing} onCleared={onCleared} besides={ROOM_BESIDES_SCENE} />
      <FadeIn order={1} style={styles.copy}>
        <ThemedText variant="display" accessibilityRole="header">
          {'One text.\nA hundred theories.'}
        </ThemedText>
        <ThemedText color="textMuted">Let’s figure out what actually happened.</ThemedText>
      </FadeIn>
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  brand: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: spacing.sm,
  },
  mark: {
    alignItems: 'center',
    borderRadius: radius.pill,
    height: 26,
    justifyContent: 'center',
    width: 26,
  },
  copy: {
    gap: spacing.xs,
  },
  footer: {
    gap: spacing.sm,
  },
});

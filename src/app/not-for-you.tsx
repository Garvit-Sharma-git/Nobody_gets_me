import { useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { deleteAccount, logOut } from '@/composition/auth';
import { localHelp } from '@/composition/device';
import { useOnboardingStore } from '@/composition/stores';
import { Button } from '@/presentation/components/button';
import { ConfirmButton } from '@/presentation/components/confirm-button';
import { FadeIn } from '@/presentation/components/fade-in';
import { Icon } from '@/presentation/components/icon';
import { ThemedText } from '@/presentation/components/themed-text';
import { AUTH_ERROR_TEXT } from '@/presentation/features/account/auth-errors';
import { AuthNote } from '@/presentation/features/account/components/auth-note';
import { DeletedNote } from '@/presentation/features/account/components/deleted-note';
import { OnboardingScreen } from '@/presentation/features/onboarding/components/onboarding-screen';
import { HelplineList } from '@/presentation/features/safety/helpline-list';
import { useAccountDeletion, useAuthUser } from '@/presentation/hooks/use-auth';
import { useTheme } from '@/presentation/hooks/use-theme';
import { radius, spacing } from '@/presentation/theme/tokens';

/**
 * Shown to anyone under 18. Kind, with real places to turn, and no way to argue past it. Someone
 * with an established account who's still signed in can delete it here, the same way as in
 * Settings, or log out; either way, the app stays closed on this phone. Only a development build
 * can start onboarding again, so testing this path never locks anyone out.
 */
export default function NotForYouScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const help = localHelp();
  const user = useAuthUser();
  const deleting = useAccountDeletion() === 'working';
  const [problem, setProblem] = useState<string | null>(null);
  return (
    <OnboardingScreen
      step={null}
      showBack={false}
      footer={
        <>
          {user ? (
            <>
              <ConfirmButton
                testID="under-18-delete-account"
                label="Delete my account"
                confirmLabel="Tap again to delete your account for good"
                busyLabel={deleting ? 'Deleting your account…' : null}
                onConfirm={() => {
                  setProblem(null);
                  void deleteAccount().then((result) => {
                    if (!result.ok) {
                      setProblem(AUTH_ERROR_TEXT[result.error]);
                    }
                  });
                }}
              />
              <Button
                testID="under-18-your-data"
                variant="quiet"
                label="Download my data"
                disabled={deleting}
                onPress={() => router.navigate('/your-data')}
              />
              <Button
                testID="under-18-log-out"
                variant="quiet"
                label="Log out"
                disabled={deleting}
                onPress={() => void logOut()}
              />
              {problem ? <AuthNote text={problem} /> : null}
            </>
          ) : (
            <DeletedNote />
          )}
          {__DEV__ ? (
            <Button
              testID="dev-restart-onboarding"
              variant="quiet"
              label="Developer: restart onboarding"
              onPress={() => useOnboardingStore.getState().reset()}
            />
          ) : null}
        </>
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

import { useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet } from 'react-native';

import { auth } from '@/composition/auth';
import { useOnboardingStore } from '@/composition/stores';
import {
  type AuthError,
  cleanEmail,
  isStrongEnough,
  isValidEmail,
  PASSWORD_MIN_LENGTH,
} from '@/domain/account/account';
import { Button } from '@/presentation/components/button';
import { FadeIn } from '@/presentation/components/fade-in';
import { PressableScale } from '@/presentation/components/pressable-scale';
import { ThemedText } from '@/presentation/components/themed-text';
import { AUTH_ERROR_TEXT } from '@/presentation/features/account/auth-errors';
import { AuthField } from '@/presentation/features/account/components/auth-field';
import { AuthNote } from '@/presentation/features/account/components/auth-note';
import { AuthScreen } from '@/presentation/features/account/components/auth-screen';
import { GoogleButton } from '@/presentation/features/account/components/google-button';
import { spacing } from '@/presentation/theme/tokens';

/**
 * Making the account: Google, or an email and a password, which open only when chosen so the
 * screen stays light. If the email needs confirming, a link is sent next. Someone who already has
 * an account can log in from here instead.
 */
export default function SignUpScreen() {
  const router = useRouter();
  const adultConfirmedAt = useOnboardingStore((state) => state.adultConfirmedAt);
  const [withEmail, setWithEmail] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<AuthError | null>(null);
  const [busy, setBusy] = useState(false);

  const create = async () => {
    if (busy) {
      return;
    }
    const address = cleanEmail(email);
    if (!isValidEmail(address)) {
      setError('invalid-email');
      return;
    }
    if (!isStrongEnough(password)) {
      setError('weak-password');
      return;
    }
    setBusy(true);
    setError(null);
    const result = await auth.signUp(
      address,
      password,
      adultConfirmedAt ?? new Date().toISOString(),
    );
    setBusy(false);
    if (!result.ok) {
      setError(result.error);
    } else if (result.needsConfirmation) {
      router.push({ pathname: '/auth/verify', params: { email: address } });
    }
    // Otherwise the person is signed in, and the guards move on to onboarding.
  };

  const logInInstead = (
    <Button
      testID="sign-up-log-in"
      variant="quiet"
      label={error === 'email-taken' ? 'Log in instead' : 'I already have an account'}
      onPress={() => router.replace({ pathname: '/auth/log-in', params: { email } })}
    />
  );

  return (
    <AuthScreen
      title="Let’s make this yours."
      line="Save your reflections and come back whenever you need a little clarity."
      footer={
        withEmail ? (
          <>
            <Button
              testID="sign-up-submit"
              label={busy ? 'Creating your account…' : 'Create account'}
              haptic="confirm"
              disabled={busy}
              onPress={() => void create()}
            />
            {logInInstead}
          </>
        ) : (
          logInInstead
        )
      }>
      <GoogleButton adultConfirmedAt={adultConfirmedAt} onError={setError} divider={withEmail} />
      {withEmail ? (
        <FadeIn style={styles.form}>
          <AuthField
            testID="sign-up-email"
            label="Email"
            placeholder="you@example.com"
            keyboardType="email-address"
            autoComplete="email"
            textContentType="emailAddress"
            value={email}
            onChangeText={(text) => {
              setError(null);
              setEmail(text);
            }}
          />
          <AuthField
            testID="sign-up-password"
            label="Password"
            hint={`At least ${PASSWORD_MIN_LENGTH} characters`}
            secret
            autoComplete="new-password"
            textContentType="newPassword"
            value={password}
            onChangeText={(text) => {
              setError(null);
              setPassword(text);
            }}
            onSubmitEditing={() => void create()}
          />
        </FadeIn>
      ) : (
        <Button
          testID="sign-up-with-email"
          variant="secondary"
          icon="mail-outline"
          label="Continue with email"
          onPress={() => setWithEmail(true)}
        />
      )}
      {error ? <AuthNote text={AUTH_ERROR_TEXT[error]} /> : null}
      <PressableScale
        testID="sign-up-privacy"
        accessibilityRole="link"
        accessibilityLabel="By creating an account you agree to the privacy notice. Read it"
        onPress={() => router.push('/privacy-notice')}>
        <ThemedText variant="caption" color="textMuted">
          By creating an account you agree to the{' '}
          <ThemedText variant="caption" color="primary" style={styles.link}>
            privacy notice
          </ThemedText>
          .
        </ThemedText>
      </PressableScale>
    </AuthScreen>
  );
}

const styles = StyleSheet.create({
  form: {
    gap: spacing.md,
  },
  link: {
    textDecorationLine: 'underline',
  },
});

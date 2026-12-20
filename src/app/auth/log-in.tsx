import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';

import { auth } from '@/composition/auth';
import { type AuthError, cleanEmail, isValidEmail } from '@/domain/account/account';
import { Button } from '@/presentation/components/button';
import { AUTH_ERROR_TEXT } from '@/presentation/features/account/auth-errors';
import { AuthField } from '@/presentation/features/account/components/auth-field';
import { AuthNote } from '@/presentation/features/account/components/auth-note';
import { AuthScreen } from '@/presentation/features/account/components/auth-screen';
import { GoogleButton } from '@/presentation/features/account/components/google-button';

/**
 * Google, or email and password. A forgotten password can be reset with a code. Someone new who
 * picks Google here skipped the age step, so onboarding asks them to confirm they're 18.
 */
export default function LogInScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ email?: string }>();
  const [email, setEmail] = useState(params.email ?? '');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<AuthError | null>(null);
  const [busy, setBusy] = useState(false);

  const logIn = async () => {
    const address = cleanEmail(email);
    if (!isValidEmail(address)) {
      setError('invalid-email');
      return;
    }
    setBusy(true);
    setError(null);
    const result = await auth.logIn(address, password);
    setBusy(false);
    if (result.ok) {
      return;
    }
    if (result.error === 'email-not-confirmed') {
      // Never confirmed: send a fresh code and ask for it.
      void auth.resendSignUpCode(address);
      router.push({ pathname: '/auth/verify', params: { email: address } });
      return;
    }
    setError(result.error);
  };

  return (
    <AuthScreen
      title="Welcome back"
      footer={
        <>
          <Button
            testID="log-in-submit"
            label={busy ? 'Logging in…' : 'Log in'}
            haptic="confirm"
            disabled={busy || password.length === 0}
            onPress={() => void logIn()}
          />
          <Button
            testID="log-in-forgot"
            variant="quiet"
            label="Forgot your password?"
            onPress={() =>
              router.push({ pathname: '/auth/reset', params: { email: cleanEmail(email) } })
            }
          />
        </>
      }>
      <GoogleButton adultConfirmedAt={null} onError={setError} />
      <AuthField
        testID="log-in-email"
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
        testID="log-in-password"
        label="Password"
        secret
        autoComplete="current-password"
        textContentType="password"
        value={password}
        onChangeText={(text) => {
          setError(null);
          setPassword(text);
        }}
        onSubmitEditing={() => void logIn()}
      />
      {error ? <AuthNote text={AUTH_ERROR_TEXT[error]} /> : null}
    </AuthScreen>
  );
}

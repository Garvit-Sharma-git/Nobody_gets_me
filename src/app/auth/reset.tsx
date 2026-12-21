import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';

import { auth } from '@/composition/auth';
import { type AuthError, cleanEmail, isValidEmail } from '@/domain/account/account';
import { Button } from '@/presentation/components/button';
import { AUTH_ERROR_TEXT } from '@/presentation/features/account/auth-errors';
import { AuthField } from '@/presentation/features/account/components/auth-field';
import { AuthNote } from '@/presentation/features/account/components/auth-note';
import { AuthScreen } from '@/presentation/features/account/components/auth-screen';

/**
 * A forgotten password: the email, then a link in the inbox to set a new one. Afterwards the
 * person logs in with it.
 */
export default function ResetPasswordScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ email?: string }>();
  const [email, setEmail] = useState(params.email ?? '');
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [error, setError] = useState<AuthError | null>(null);
  const [busy, setBusy] = useState(false);

  const send = async () => {
    const address = cleanEmail(email);
    if (!isValidEmail(address)) {
      setError('invalid-email');
      return;
    }
    setBusy(true);
    setError(null);
    const result = await auth.sendPasswordReset(address);
    setBusy(false);
    if (result.ok) {
      setSentTo(address);
    } else {
      setError(result.error);
    }
  };

  if (sentTo) {
    return (
      <AuthScreen
        title="Check your email"
        line={`If there’s an account for ${sentTo}, a link to set a new password is on its way. Then log in with it.`}
        footer={
          <>
            <Button
              testID="reset-back"
              label="Back to log in"
              onPress={() =>
                router.replace({ pathname: '/auth/log-in', params: { email: sentTo } })
              }
            />
            <Button
              testID="reset-resend"
              variant="quiet"
              label="Send the link again"
              onPress={() => void send()}
            />
          </>
        }>
        {error ? <AuthNote text={AUTH_ERROR_TEXT[error]} /> : null}
      </AuthScreen>
    );
  }

  return (
    <AuthScreen
      title="Reset your password"
      line="We’ll email you a link to set a new one."
      footer={
        <Button
          testID="reset-send"
          label={busy ? 'Sending…' : 'Send link'}
          disabled={busy}
          onPress={() => void send()}
        />
      }>
      <AuthField
        testID="reset-email"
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
        onSubmitEditing={() => void send()}
      />
      {error ? <AuthNote text={AUTH_ERROR_TEXT[error]} /> : null}
    </AuthScreen>
  );
}

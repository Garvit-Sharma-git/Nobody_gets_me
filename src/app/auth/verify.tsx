import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { auth } from '@/composition/auth';
import type { AuthError } from '@/domain/account/account';
import { Button } from '@/presentation/components/button';
import { AUTH_ERROR_TEXT } from '@/presentation/features/account/auth-errors';
import { AuthField } from '@/presentation/features/account/components/auth-field';
import { AuthNote } from '@/presentation/features/account/components/auth-note';
import { AuthScreen } from '@/presentation/features/account/components/auth-screen';

/** The code from the confirmation email. Confirming it signs the person in. */
export default function VerifyEmailScreen() {
  const { email = '' } = useLocalSearchParams<{ email?: string }>();
  const [code, setCode] = useState('');
  const [error, setError] = useState<AuthError | null>(null);
  const [resent, setResent] = useState(false);
  const [busy, setBusy] = useState(false);

  const confirm = async () => {
    setBusy(true);
    setError(null);
    const result = await auth.confirmSignUp(email, code);
    setBusy(false);
    // Once confirmed the person is signed in, and the guards move on to onboarding.
    if (!result.ok) {
      setError(result.error);
    }
  };

  const resend = async () => {
    setError(null);
    setResent(false);
    const result = await auth.resendSignUpCode(email);
    if (result.ok) {
      setResent(true);
    } else {
      setError(result.error);
    }
  };

  return (
    <AuthScreen
      title="Check your email"
      line={`Enter the 6-digit code we sent to ${email}.`}
      footer={
        <>
          <Button
            testID="verify-submit"
            label={busy ? 'Checking…' : 'Confirm'}
            haptic="confirm"
            disabled={busy || code.length !== 6}
            onPress={() => void confirm()}
          />
          <Button
            testID="verify-resend"
            variant="quiet"
            label="Send a new code"
            onPress={() => void resend()}
          />
        </>
      }>
      <AuthField
        testID="verify-code"
        label="Code"
        placeholder="123456"
        keyboardType="number-pad"
        maxLength={6}
        autoComplete="one-time-code"
        textContentType="oneTimeCode"
        value={code}
        onChangeText={(text) => {
          setError(null);
          setCode(text.replace(/\D/g, ''));
        }}
      />
      {error ? <AuthNote text={AUTH_ERROR_TEXT[error]} /> : null}
      {resent ? <AuthNote kind="done" text="A new code is on its way. Check your inbox." /> : null}
    </AuthScreen>
  );
}

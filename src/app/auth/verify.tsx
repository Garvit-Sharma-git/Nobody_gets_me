import { useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { AppState } from 'react-native';

import { auth, logOut } from '@/composition/auth';
import type { AuthError } from '@/domain/account/account';
import { Button } from '@/presentation/components/button';
import { AUTH_ERROR_TEXT } from '@/presentation/features/account/auth-errors';
import { AuthNote } from '@/presentation/features/account/components/auth-note';
import { AuthScreen } from '@/presentation/features/account/components/auth-screen';

/**
 * Waiting for the email to be confirmed. The person taps the link in the email, comes back, and
 * the app checks again by itself; once it's confirmed they're signed in and move on.
 */
export default function VerifyEmailScreen() {
  const params = useLocalSearchParams<{ email?: string }>();
  const email = auth.pendingEmail() ?? params.email ?? '';
  const [error, setError] = useState<AuthError | null>(null);
  const [resent, setResent] = useState(false);
  const [busy, setBusy] = useState(false);

  const check = async (quietly = false) => {
    setBusy(true);
    const result = await auth.checkConfirmation();
    setBusy(false);
    // Confirmed: the guards move on to onboarding.
    if (!result.ok && !quietly) {
      setError(result.error);
    }
  };

  // Coming back from the email app is the moment it's most likely confirmed.
  useEffect(() => {
    const listener = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        void check(true);
      }
    });
    return () => listener.remove();
  }, []);

  const resend = async () => {
    setError(null);
    setResent(false);
    const result = await auth.resendConfirmation();
    if (result.ok) {
      setResent(true);
    } else {
      setError(result.error);
    }
  };

  return (
    <AuthScreen
      title="Check your email"
      line={`We sent a link to ${email}. Tap it to confirm your email, then come back here.`}
      footer={
        <>
          <Button
            testID="verify-submit"
            label={busy ? 'Checking…' : 'I’ve confirmed it'}
            haptic="confirm"
            disabled={busy}
            onPress={() => {
              setError(null);
              void check();
            }}
          />
          <Button
            testID="verify-resend"
            variant="quiet"
            label="Send the link again"
            onPress={() => void resend()}
          />
          <Button
            testID="verify-other-email"
            variant="quiet"
            label="Use a different email"
            onPress={() => void logOut()}
          />
        </>
      }>
      {error ? <AuthNote text={AUTH_ERROR_TEXT[error]} /> : null}
      {resent ? <AuthNote kind="done" text="A new link is on its way. Check your inbox." /> : null}
    </AuthScreen>
  );
}

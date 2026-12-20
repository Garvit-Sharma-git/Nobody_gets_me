import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { auth } from '@/composition/auth';
import {
  type AuthError,
  cleanEmail,
  isStrongEnough,
  isValidEmail,
  PASSWORD_MIN_LENGTH,
} from '@/domain/account/account';
import { Button } from '@/presentation/components/button';
import { AUTH_ERROR_TEXT } from '@/presentation/features/account/auth-errors';
import { AuthField } from '@/presentation/features/account/components/auth-field';
import { AuthNote } from '@/presentation/features/account/components/auth-note';
import { AuthScreen } from '@/presentation/features/account/components/auth-screen';

/**
 * A forgotten password: the email first, then the code that arrives and a new password. Saving
 * it signs the person in.
 */
export default function ResetPasswordScreen() {
  const params = useLocalSearchParams<{ email?: string }>();
  const [email, setEmail] = useState(params.email ?? '');
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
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
    const result = await auth.sendResetCode(address);
    setBusy(false);
    if (result.ok) {
      setSentTo(address);
    } else {
      setError(result.error);
    }
  };

  const save = async () => {
    if (!sentTo) {
      return;
    }
    // Checked first: a valid code signs the person in straight away.
    if (!isStrongEnough(password)) {
      setError('weak-password');
      return;
    }
    setBusy(true);
    setError(null);
    const result = await auth.resetPassword(sentTo, code, password);
    setBusy(false);
    if (!result.ok) {
      setError(result.error);
    }
  };

  if (!sentTo) {
    return (
      <AuthScreen
        title="Reset your password"
        line="We’ll email you a code to set a new one."
        footer={
          <Button
            testID="reset-send"
            label={busy ? 'Sending…' : 'Send code'}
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

  return (
    <AuthScreen
      title="Set a new password"
      line={`If there’s an account for ${sentTo}, a 6-digit code is on its way.`}
      footer={
        <>
          <Button
            testID="reset-save"
            label={busy ? 'Saving…' : 'Save new password'}
            haptic="confirm"
            disabled={busy || code.length !== 6}
            onPress={() => void save()}
          />
          <Button
            testID="reset-resend"
            variant="quiet"
            label="Send a new code"
            onPress={() => void send()}
          />
        </>
      }>
      <AuthField
        testID="reset-code"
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
      <AuthField
        testID="reset-password"
        label="New password"
        hint={`At least ${PASSWORD_MIN_LENGTH} characters`}
        secret
        autoComplete="new-password"
        textContentType="newPassword"
        value={password}
        onChangeText={(text) => {
          setError(null);
          setPassword(text);
        }}
      />
      {error ? <AuthNote text={AUTH_ERROR_TEXT[error]} /> : null}
    </AuthScreen>
  );
}

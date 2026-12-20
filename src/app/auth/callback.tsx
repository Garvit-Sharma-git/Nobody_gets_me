import * as Linking from 'expo-linking';
import { useRouter } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { useEffect, useState } from 'react';

import { auth } from '@/composition/auth';
import { Button } from '@/presentation/components/button';
import { AUTH_ERROR_TEXT } from '@/presentation/features/account/auth-errors';
import { AuthNote } from '@/presentation/features/account/components/auth-note';
import { AuthScreen } from '@/presentation/features/account/components/auth-screen';

/**
 * Where Google sends the person back. In a browser's sign-in window this hands the result to the
 * page that opened it, which finishes signing in. Opened as a link instead, it finishes here.
 */
export default function AuthCallbackScreen() {
  const router = useRouter();
  const url = Linking.useLinkingURL();
  const [problem, setProblem] = useState<string | null>(null);

  useEffect(() => {
    if (WebBrowser.maybeCompleteAuthSession().type === 'success' || !url) {
      return;
    }
    void auth.completeRedirect(url).then((result) => {
      // Signed in: the guards move on. Otherwise say what happened.
      if (!result.ok && result.error !== 'cancelled') {
        setProblem(AUTH_ERROR_TEXT[result.error]);
      }
    });
  }, [url]);

  return (
    <AuthScreen
      title={problem ? 'That didn’t work' : 'Signing you in…'}
      footer={
        problem ? (
          <Button testID="callback-back" label="Back" onPress={() => router.replace('/auth')} />
        ) : null
      }>
      {problem ? <AuthNote text={problem} /> : null}
    </AuthScreen>
  );
}

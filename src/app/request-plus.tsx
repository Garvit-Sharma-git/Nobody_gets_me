import { Redirect } from 'expo-router';
import { useEffect, useState } from 'react';

import { auth } from '@/composition/auth';
import { requestPlus } from '@/composition/use-cases';

/**
 * Where the website's "Request" for Plus lands. It shows nothing: the request is noted (with the
 * account, or on this phone until there is one), and the person goes on to sign up, or Home if
 * they already have an account. No plan, price or upgrade appears in the app while Plus can't be
 * bought.
 */
export default function RequestPlusScreen() {
  const [noted, setNoted] = useState(false);
  useEffect(() => {
    let live = true;
    void requestPlus().finally(() => live && setNoted(true));
    return () => {
      live = false;
    };
  }, []);
  if (!noted) {
    return null;
  }
  return <Redirect href={auth.user() ? '/' : '/auth/age'} />;
}

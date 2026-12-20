import { useRouter } from 'expo-router';

import { usePlansStore, usePreferencesStore } from '@/composition/stores';
import { freeSessionsLeft } from '@/domain/plans/plans';

/**
 * Starts a call. The first time, a sheet asks which voice to hear; after that the call starts
 * straight away in that voice, and Settings can change it. A call is a Clarity Session spoken
 * aloud, so the month's free sessions apply the same way.
 */
export function useStartCall(): () => void {
  const router = useRouter();
  const left = usePlansStore((state) => freeSessionsLeft(state));
  const voice = usePreferencesStore((state) => state.callVoice);
  return () => {
    if (left <= 0) {
      router.push({ pathname: '/plans', params: { reason: 'limit' } });
      return;
    }
    if (voice) {
      router.push({ pathname: '/call/live', params: voice });
      return;
    }
    router.push('/call');
  };
}

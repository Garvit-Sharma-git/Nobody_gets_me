import { useRouter } from 'expo-router';

import { usePlansStore } from '@/composition/stores';
import { freeSessionsLeft } from '@/domain/plans/plans';

/**
 * Starts a call, which begins with choosing a voice. A call is a Clarity Session spoken aloud,
 * so the month's free sessions apply the same way.
 */
export function useStartCall(): () => void {
  const router = useRouter();
  const left = usePlansStore((state) => freeSessionsLeft(state));
  return () => {
    if (left <= 0) {
      router.push({ pathname: '/plans', params: { reason: 'limit' } });
      return;
    }
    router.push('/call');
  };
}

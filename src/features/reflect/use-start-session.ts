import { useRouter } from 'expo-router';

import { freeSessionsLeft, usePlansStore } from '@/features/plans/store';

/**
 * Starts a Clarity Session, optionally from a starter prompt. When the month's free sessions
 * are used up, the plans explain why first; saved cards and help never are locked.
 */
export function useStartSession(): (prompt?: number) => void {
  const router = useRouter();
  const left = usePlansStore((state) => freeSessionsLeft(state));
  return (prompt) => {
    if (left <= 0) {
      router.push({ pathname: '/plans', params: { reason: 'limit' } });
      return;
    }
    router.push(
      prompt === undefined
        ? '/session'
        : { pathname: '/session', params: { prompt: String(prompt) } },
    );
  };
}

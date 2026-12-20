import { useRouter } from 'expo-router';

import { usePlansStore } from '@/composition/stores';
import { freeSessionsLeft } from '@/domain/plans/plans';

/**
 * Opens the Chat tab for a new Clarity Session, optionally from a starter prompt. When the
 * month's free sessions are used up, the plans explain why first; saved chats and help are never
 * locked.
 */
export function useStartSession(): (prompt?: number) => void {
  const router = useRouter();
  const left = usePlansStore((state) => freeSessionsLeft(state));
  return (prompt) => {
    if (left <= 0) {
      router.push({ pathname: '/plans', params: { reason: 'limit' } });
      return;
    }
    router.navigate({
      pathname: '/chat',
      params: {
        // A new value each time, so the chat knows to begin again if the last one is finished.
        fresh: String(Date.now()),
        ...(prompt === undefined ? {} : { prompt: String(prompt) }),
      },
    });
  };
}

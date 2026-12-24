import { useRouter } from 'expo-router';

import { usePlansStore } from '@/composition/stores';
import { ENABLE_PLUS_PURCHASES } from '@/config/features';
import { freeSessionsLeft } from '@/domain/plans/plans';

/**
 * Opens the Chat tab for a new Clarity Session. When the month's free sessions are used up, the
 * chat says so itself, with saved cards a tap away and no way to pay. Once Plus purchases are on,
 * the plans explain why first instead. Saved chats and help are never locked.
 */
export function useStartSession(): () => void {
  const router = useRouter();
  const left = usePlansStore((state) => freeSessionsLeft(state));
  return () => {
    if (left <= 0 && ENABLE_PLUS_PURCHASES) {
      router.push({ pathname: '/plans', params: { reason: 'limit' } });
      return;
    }
    router.navigate({
      pathname: '/chat',
      // A new value each time, so the chat knows to begin again if the last one is finished.
      params: { fresh: String(Date.now()) },
    });
  };
}

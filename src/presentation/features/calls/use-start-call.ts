import { type Href, useRouter } from 'expo-router';

import { usePlansStore, usePreferencesStore } from '@/composition/stores';
import type { CallOpening } from '@/domain/calls/types';
import { freeSessionsLeft } from '@/domain/plans/plans';

/**
 * Starts a call. The first time, a sheet asks which voice to hear; after that the call starts
 * straight away in that voice, and Settings can change it. A call is a Clarity Session spoken
 * aloud, so the month's free sessions apply the same way. The evening call starts the same way
 * once answered, and takes the place of its incoming screen.
 */
export function useStartCall(opening: CallOpening = 'usual'): () => void {
  const router = useRouter();
  const left = usePlansStore((state) => freeSessionsLeft(state));
  const voice = usePreferencesStore((state) => state.callVoice);
  const go = (href: Href) => (opening === 'evening' ? router.replace(href) : router.push(href));
  return () => {
    if (left <= 0) {
      go({ pathname: '/plans', params: { reason: 'limit' } });
      return;
    }
    if (voice) {
      go({ pathname: '/call/live', params: { ...voice, opening } });
      return;
    }
    go({ pathname: '/call', params: { opening } });
  };
}

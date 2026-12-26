import { useRouter } from 'expo-router';
import { useEffect, useRef, useSyncExternalStore } from 'react';
import { AppState } from 'react-native';

import { historySync } from '@/composition/use-cases';
import type { HistoryStatus } from '@/application/sync/history-sync';
import { useAuthUser } from '@/presentation/hooks/use-auth';

/** Where this phone stands with the account's history. */
export function useHistoryStatus(): HistoryStatus {
  return useSyncExternalStore(historySync.watch, historySync.status, historySync.status);
}

/**
 * While the app is open: syncs the history with the account, looks for changes from other
 * devices whenever the app comes back, and, the first time a new device needs the recovery key,
 * asks for it once. Closing it, for "Not now", leaves it in Settings and History.
 */
export function useHistorySync(): void {
  const router = useRouter();
  const userId = useAuthUser()?.id ?? null;
  const status = useHistoryStatus();
  const askedFor = useRef<string | null>(null);

  useEffect(() => {
    if (!userId) {
      return;
    }
    historySync.start(userId);
    return () => historySync.pause();
  }, [userId]);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        historySync.look();
        historySync.retry();
      }
    });
    return () => subscription.remove();
  }, []);

  useEffect(() => {
    if (status === 'needs-key' && userId && askedFor.current !== userId) {
      askedFor.current = userId;
      router.push('/history-sync');
    }
  }, [router, status, userId]);
}

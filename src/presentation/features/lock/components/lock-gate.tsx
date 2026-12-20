import { useEffect, useRef, useState } from 'react';
import { AppState, StyleSheet, View } from 'react-native';

import { useLockStore } from '@/composition/stores';
import { RELOCK_AFTER_MS } from '@/domain/lock/rules';
import { EmojiBadge } from '@/presentation/components/emoji-badge';
import { LockScreen } from '@/presentation/features/lock/components/lock-screen';
import { useTheme } from '@/presentation/hooks/use-theme';

/**
 * Keeps the app private on a shared phone. With the lock on, it locks again after a minute in
 * the background, and hides the screen in the app switcher so nothing personal shows there.
 */
export function LockGate() {
  const { colors } = useTheme();
  const enabled = useLockStore((state) => state.enabled);
  const locked = useLockStore((state) => state.locked);
  const lock = useLockStore((state) => state.lock);
  const [covered, setCovered] = useState(false);
  const leftAt = useRef<number | null>(null);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        setCovered(false);
        if (leftAt.current !== null && Date.now() - leftAt.current > RELOCK_AFTER_MS) {
          lock();
        }
        leftAt.current = null;
      } else {
        setCovered(true);
        leftAt.current ??= Date.now();
      }
    });
    return () => subscription.remove();
  }, [lock]);

  if (enabled && locked) {
    return <LockScreen />;
  }
  if (enabled && covered) {
    return (
      <View
        pointerEvents="none"
        style={[StyleSheet.absoluteFill, styles.cover, { backgroundColor: colors.background }]}>
        <EmojiBadge emoji="🔒" tint="mint" />
      </View>
    );
  }
  return null;
}

const styles = StyleSheet.create({
  cover: {
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 10,
  },
});

import type { AuthUser } from '@/application/ports/auth';

/**
 * The signed-in person, held so screens can watch it. The same object is kept until something
 * about the person actually changes, so watchers don't redraw for nothing.
 */
export function createSessionCell() {
  let user: AuthUser | null = null;
  let loaded = false;
  const listeners = new Set<() => void>();
  const notify = () => listeners.forEach((listener) => listener());

  return {
    user: () => user,
    loaded: () => loaded,
    watch: (listener: () => void) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    set(next: AuthUser | null) {
      const same =
        next?.id === user?.id &&
        next?.email === user?.email &&
        next?.adultConfirmedAt === user?.adultConfirmedAt;
      if (!same) {
        user = next;
        notify();
      }
    },
    markLoaded() {
      if (!loaded) {
        loaded = true;
        notify();
      }
    },
  };
}

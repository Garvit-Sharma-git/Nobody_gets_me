import type { AuthUser } from '@/application/ports/auth';

/**
 * The signed-in person, and anyone waiting to confirm their email, held so screens can watch
 * them. The same object is kept until something about the person actually changes, so watchers
 * don't redraw for nothing.
 */
export function createSessionCell() {
  let user: AuthUser | null = null;
  let pending: string | null = null;
  let loaded = false;
  const listeners = new Set<() => void>();
  const notify = () => listeners.forEach((listener) => listener());

  return {
    user: () => user,
    pending: () => pending,
    loaded: () => loaded,
    watch: (listener: () => void) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    set(next: AuthUser | null, waiting: string | null = null) {
      const same =
        next?.id === user?.id &&
        next?.email === user?.email &&
        next?.adultConfirmedAt === user?.adultConfirmedAt &&
        next?.ageBlockedAt === user?.ageBlockedAt &&
        next?.newAccount === user?.newAccount &&
        JSON.stringify(next?.setup ?? null) === JSON.stringify(user?.setup ?? null) &&
        waiting === pending;
      if (!same) {
        user = next;
        pending = waiting;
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

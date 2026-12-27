import type { Persistence } from 'firebase/auth';

import { secureStorage } from '@/infrastructure/storage/secure-json-storage';

/**
 * Where Firebase Auth keeps the signed-in session in a browser: the same encrypted storage as
 * saved cards, instead of plain text in localStorage, since the session's refresh token is enough
 * to sign in as the person. The name and shape are Firebase's own, so a session from before is
 * found and sealed on its first read, and nobody has to log in again.
 *
 * If the browser refuses the encrypted storage, the session isn't written anywhere: it lasts until
 * the page closes.
 *
 * Firebase's published types keep this shape to themselves; it's the one its React Native storage
 * has. Tabs tell each other when the session changes, so logging out in one logs out in all.
 */
type Listener = () => void;

const CHANNEL = 'ngm.session';
const PROBE = 'ngm.session-probe';

export class SealedSession {
  static type = 'LOCAL' as const;
  readonly type = 'LOCAL' as const;
  readonly _shouldAllowMigration = true;

  private readonly listeners = new Map<string, Set<Listener>>();
  private readonly channel =
    typeof BroadcastChannel === 'function' ? new BroadcastChannel(CHANNEL) : null;

  constructor() {
    // Only the entry's name is ever sent, and a tab never hears itself.
    this.channel?.addEventListener('message', (event: MessageEvent<unknown>) => {
      this.listeners.get(String(event.data))?.forEach((listener) => listener());
    });
  }

  async _isAvailable(): Promise<boolean> {
    try {
      await secureStorage.setItem(PROBE, '1');
      const kept = await secureStorage.getItem(PROBE);
      await secureStorage.removeItem(PROBE);
      return kept === '1';
    } catch {
      return false;
    }
  }

  async _get(key: string): Promise<unknown> {
    const saved = await secureStorage.getItem(key);
    return saved === null ? null : JSON.parse(saved);
  }

  async _set(key: string, value: unknown): Promise<void> {
    await secureStorage.setItem(key, JSON.stringify(value));
    this.channel?.postMessage(key);
  }

  async _remove(key: string): Promise<void> {
    await secureStorage.removeItem(key);
    this.channel?.postMessage(key);
  }

  _addListener(key: string, listener: Listener): void {
    this.listeners.set(key, (this.listeners.get(key) ?? new Set()).add(listener));
  }

  _removeListener(key: string, listener: Listener): void {
    this.listeners.get(key)?.delete(listener);
  }
}

/** Firebase makes the one instance itself. */
export const sealedSession = SealedSession as unknown as Persistence;

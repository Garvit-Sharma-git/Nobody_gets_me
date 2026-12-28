import type { AccountRecord } from '@/application/ports/account-record';
import type { AuthUser } from '@/application/ports/auth';
import type { PlusRequestState, Port } from '@/application/ports/state';

export type PlusRequestDeps = {
  store: Port<PlusRequestState>;
  account: AccountRecord;
  /** Who's signed in, if anyone. */
  user: () => AuthUser | null;
  now?: () => Date;
};

/**
 * Asking for Plus, from the website's Request, while it can't be bought: the account keeps when
 * they asked, so there's a list of who would like it. Nothing is bought, offered or shown in the
 * app, and nothing reaches the billing provider.
 *
 * Someone who isn't signed in yet has the request kept on this phone, and the account hears it
 * once they've signed up or logged in.
 */
export function createPlusRequest(deps: PlusRequestDeps) {
  const state = deps.store.getState;
  const now = () => (deps.now?.() ?? new Date()).toISOString();

  /** Tells the account about a waiting request. True once it has it, or nothing was waiting. */
  async function deliver(): Promise<boolean> {
    const at = state().pendingAt;
    if (!at) {
      return true;
    }
    if (!deps.user()) {
      return false;
    }
    try {
      await deps.account.save({ plusRequestedAt: at });
    } catch {
      // Offline, say: it stays waiting, and goes with the next sign-in or request.
      return false;
    }
    state().clear();
    return true;
  }

  return {
    /** The website's Request: noted now, and with the account as soon as there is one. */
    ask(): Promise<boolean> {
      state().ask(now());
      return deliver();
    },
    deliver,
  };
}

export type PlusRequest = ReturnType<typeof createPlusRequest>;

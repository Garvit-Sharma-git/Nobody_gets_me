import type { AccountRecord } from '@/application/ports/account-record';
import type { AuthUser } from '@/application/ports/auth';
import type { Port, PreferencesState } from '@/application/ports/state';
import {
  DEFAULT_PREFERENCES,
  samePreferences,
  type SyncedPreferences,
  syncedPreferences,
} from '@/domain/preferences/preferences';

/**
 * The settings that follow the account to every device: the call voice, soft sounds, the pause
 * animal, and whether to offer revisit reminders. They're only choices, so they live in the
 * account's record beside how the app was set up.
 *
 * Signing in takes the account's settings, which win over the phone's. A change on the phone
 * shows at once and goes to the account straight after; if that fails, such as offline, the next
 * change tries again, and the phone carries on as it is.
 */
export function createPreferenceSync(deps: {
  store: Port<PreferencesState> & {
    subscribe: (listener: (state: PreferencesState) => void) => () => void;
  };
  account: AccountRecord;
  user: () => AuthUser | null;
}) {
  let adoptedFor: string | null = null;
  /** What the account was last told, or has; null when it may not know the phone's settings. */
  let told: SyncedPreferences | null = null;
  let adopting = false;

  function send(preferences: SyncedPreferences) {
    told = preferences;
    deps.account.save({ preferences }).catch(() => {
      told = null;
    });
  }

  deps.store.subscribe((state) => {
    const user = deps.user();
    if (adopting || !user || user.id !== adoptedFor) {
      return;
    }
    const now = syncedPreferences(state);
    if (!told || !samePreferences(now, told)) {
      send(now);
    }
  });

  return {
    /** Someone signed in, and the phone's settings have been read: the account's win. */
    adopt(user: AuthUser): void {
      adoptedFor = user.id;
      const theirs = user.preferences ?? null;
      if (!theirs) {
        const mine = syncedPreferences(deps.store.getState());
        // An account from before settings followed it learns this phone's, unless they're the defaults.
        if (!samePreferences(mine, syncedPreferences(DEFAULT_PREFERENCES))) {
          send(mine);
        } else {
          told = null;
        }
        return;
      }
      adopting = true;
      try {
        const state = deps.store.getState();
        state.setRevisitReminders(theirs.revisitReminders);
        state.setCallVoice(theirs.callVoice);
        state.setSounds(theirs.sounds);
        state.setPauseAnimal(theirs.pauseAnimal);
      } finally {
        adopting = false;
      }
      told = theirs;
    },

    /**
     * "Delete everything" has just cleared the account's settings: the phone's, about to go back
     * to the defaults, aren't sent, so the account is left with none.
     */
    cleared(): void {
      told = syncedPreferences(DEFAULT_PREFERENCES);
    },

    /** Signed out: nothing more is sent, so clearing the phone never reaches the account. */
    forget(): void {
      adoptedFor = null;
      told = null;
    },
  };
}

export type PreferenceSync = ReturnType<typeof createPreferenceSync>;

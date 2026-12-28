import type { AccountRecord, AccountRecordChanges } from '@/application/ports/account-record';
import type { AuthUser } from '@/application/ports/auth';
import type { OnboardingState, Port } from '@/application/ports/state';
import { type Interest, INTERESTS } from '@/domain/clarity/taxonomy';
import { MAX_INTERESTS, withAccountSetup } from '@/domain/onboarding/steps';
import { type SupportMode, supportModeOf } from '@/domain/onboarding/types';

export type OnboardingDeps = {
  store: Port<OnboardingState>;
  account: AccountRecord;
  /** Who's signed in, if anyone. Nothing is written to an account before there is one. */
  user: () => AuthUser | null;
  now?: () => Date;
};

/** Up to three real interests, in the order picked, each once. */
export function validInterests(interests: Interest[]): Interest[] {
  return [...new Set(interests)].filter((id) => id in INTERESTS).slice(0, MAX_INTERESTS);
}

/**
 * Onboarding's choices, with the account's record as the source of truth. Each change is written
 * to the account first, and only once the account confirms it does the phone take it in: a
 * failed write leaves everything as it was and says so (`false`), so the screen can offer to try
 * again. Writes go one at a time, in order, and say the whole value each time, so trying again is
 * harmless and two quick changes can't overwrite each other.
 *
 * Before there's an account (the age step before signing up), choices stay on the phone.
 */
export function createOnboarding(deps: OnboardingDeps) {
  const state = deps.store.getState;
  const now = () => (deps.now?.() ?? new Date()).toISOString();

  let queue: Promise<unknown> = Promise.resolve();
  /** Writes to the account, after any write already on its way. True once the account confirms. */
  function write(changes: AccountRecordChanges): Promise<boolean> {
    if (!deps.user()) {
      return Promise.resolve(true);
    }
    const written = queue
      .then(() => deps.account.save(changes))
      .then(
        () => true,
        () => false,
      );
    queue = written;
    return written;
  }

  /** Everything about setting up that the account should know. */
  function setup(): AccountRecordChanges {
    const { privacyConsent, safetyAcknowledgedAt, completedAt, interests, supportMode } = state();
    return { privacyConsent, safetyAcknowledgedAt, completedAt, interests, supportMode };
  }

  /** Tells an account with no age outcome that its age step said under 18. */
  function tellBlocked(user: AuthUser): void {
    if (!user.adultConfirmedAt && !user.ageBlockedAt) {
      void write({ ageBlockedAt: now() });
    }
  }

  return {
    /**
     * The age step said 18 or older. An account that doesn't know yet is told first; only the
     * outcome is ever written, never the month or year.
     */
    async confirmAdult(): Promise<boolean> {
      const at = state().adultConfirmedAt ?? now();
      if (
        deps.user() &&
        !deps.user()?.adultConfirmedAt &&
        !(await write({ adultConfirmedAt: at }))
      ) {
        return false;
      }
      state().confirmAdult(at);
      return true;
    },

    /**
     * Under 18: the app closes, kindly, on this phone at once, and then for the account, so
     * another browser or cleared storage doesn't open it again. A write that fails is tried again
     * the next time the app opens (`adopt`). An account this sign-in just made is deleted instead.
     */
    blockAsUnderage(): void {
      state().blockAsUnderage();
      const user = deps.user();
      if (user && !user.newAccount) {
        tellBlocked(user);
      }
    },

    /**
     * The promise step: the privacy notice agreed and the safety note seen. Only once the account
     * has it is consent recorded here. Someone agreeing again after a new notice has finished
     * onboarding before, so the account hears all of it.
     */
    async accept(version: string): Promise<boolean> {
      const accountAdultAt = deps.user()?.adultConfirmedAt;
      const at = now();
      const consent = {
        privacyConsent: { version, acceptedAt: at },
        safetyAcknowledgedAt: state().safetyAcknowledgedAt ?? at,
      };
      const changes = state().completedAt ? { ...setup(), ...consent } : consent;
      if (!(await write(changes))) {
        return false;
      }
      if (accountAdultAt) {
        state().confirmAdult(accountAdultAt);
      }
      state().acceptPromise(version, at);
      return true;
    },

    /** Up to three; picking none is fine, and starts from a general place. */
    async chooseInterests(interests: Interest[]): Promise<boolean> {
      const picked = validInterests(interests);
      if (!(await write({ interests: picked }))) {
        return false;
      }
      state().setInterests(picked);
      return true;
    },

    /** How they like to be helped, or none. New sessions follow it; started ones keep theirs. */
    async chooseSupportMode(mode: SupportMode | null): Promise<boolean> {
      const picked = mode === null ? null : supportModeOf(mode);
      if (mode !== null && picked === null) {
        return false;
      }
      if (!(await write({ supportMode: picked }))) {
        return false;
      }
      state().setSupportMode(picked);
      return true;
    },

    /** Settings → Your starting point: both at once, with one save. */
    async savePreferences(choice: {
      interests: Interest[];
      supportMode: SupportMode | null;
    }): Promise<boolean> {
      const interests = validInterests(choice.interests);
      const supportMode = choice.supportMode === null ? null : supportModeOf(choice.supportMode);
      if (choice.supportMode !== null && supportMode === null) {
        return false;
      }
      if (!(await write({ interests, supportMode }))) {
        return false;
      }
      state().setInterests(interests);
      state().setSupportMode(supportMode);
      return true;
    },

    /**
     * The last step. Onboarding is finished only once the account has it. `startSession` opens
     * the chat; otherwise the person lands on Home.
     */
    async finish(options: { startSession?: boolean } = {}): Promise<boolean> {
      const at = state().completedAt ?? now();
      if (!(await write({ ...setup(), completedAt: at }))) {
        return false;
      }
      state().complete({ ...options, at });
      return true;
    },

    /** Settings → Withdraw consent: on the account first, so no other phone goes on without it. */
    async withdraw(): Promise<boolean> {
      if (!(await write({ privacyConsent: null }))) {
        return false;
      }
      state().withdrawPrivacy();
      return true;
    },

    /** Part of "Delete everything": the account forgets how the app was set up. Age stays. */
    async forgetSetup(): Promise<boolean> {
      if (!deps.user()) {
        return true;
      }
      const done = queue
        .then(() => deps.account.clearSetup())
        .then(
          () => true,
          () => false,
        );
      queue = done;
      return done;
    },

    /**
     * Someone signed in. What the account remembers is what counts; the phone keeps only what
     * the account doesn't say. A phone that finished onboarding before accounts remembered it
     * (an update from an earlier version) tells the account now, so it isn't asked again. So does
     * one whose age outcome never reached the account, such as after a bad connection at sign-up,
     * because the AI Worker answers only accounts that have it.
     */
    adopt(user: AuthUser): void {
      state().adopt(withAccountSetup(state(), user));
      if (state().ageBlockedAt) {
        tellBlocked(user);
        return;
      }
      if (state().adultConfirmedAt && !user.adultConfirmedAt) {
        // The moment it reaches the account. If the account already had one that couldn't be read
        // just now, the rules refuse this and keep the first.
        void write({ adultConfirmedAt: now() });
      }
      if (state().completedAt && !user.setup?.completedAt) {
        void write(setup());
      }
    },
  };
}

export type Onboarding = ReturnType<typeof createOnboarding>;

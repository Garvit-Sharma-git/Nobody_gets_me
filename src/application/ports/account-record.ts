import type { AccountSetup } from '@/domain/onboarding/types';
import type { SyncedPreferences } from '@/domain/preferences/preferences';

/** What can change in the signed-in account's record. */
export type AccountRecordChanges = Partial<AccountSetup> & {
  /** Written only while the account doesn't say yet; the age outcome never changes after that. */
  adultConfirmedAt?: string;
  /** The settings that follow the account to every device. */
  preferences?: SyncedPreferences | null;
  /** Written once, only to an account with no age outcome. Nothing can change after it. */
  ageBlockedAt?: string;
  /** When they asked to hear about Plus (the website's Request), or null once forgotten. */
  plusRequestedAt?: string | null;
};

/**
 * The signed-in account's own record, beside its email: when it confirmed being 18 or older,
 * and how the app was set up (consent, interests, what helps most, onboarding finished). It holds
 * choices and dates only, never anything the person writes. It's read with the account when they
 * sign in, so these methods only write.
 *
 * Writing can fail, such as offline. The phone keeps its own copy, so a failed write is never
 * shown as a problem; the account just catches up the next time something changes.
 */
export interface AccountRecord {
  /** Merges the changes into the record. Nothing happens when nobody is signed in. */
  save(changes: AccountRecordChanges): Promise<void>;
  /** Clears how the app was set up and its settings, as "Delete everything" does. The age outcome stays. */
  clearSetup(): Promise<void>;
}

import type { AccountRecordChanges } from '@/application/ports/account-record';
import type { Interest } from '@/domain/clarity/taxonomy';
import { INTERESTS } from '@/domain/clarity/taxonomy';
import { MAX_INTERESTS } from '@/domain/onboarding/steps';
import { type AccountSetup, SUPPORT_MODES, type SupportMode } from '@/domain/onboarding/types';
import { type SyncedPreferences, syncedPreferencesOf } from '@/domain/preferences/preferences';

/**
 * The account's record, as it's stored: in Firestore's `users/{uid}` for real accounts, and in
 * AsyncStorage for the demo. Field names are the stored ones; `firestore.rules` checks each.
 */
export type StoredRecord = {
  adultConfirmedAt?: unknown;
  ageBlockedAt?: unknown;
  privacyConsent?: unknown;
  safetyAcknowledgedAt?: unknown;
  onboardingCompletedAt?: unknown;
  interests?: unknown;
  supportMode?: unknown;
  preferences?: unknown;
  plusRequestedAt?: unknown;
};

const text = (value: unknown, max = 40): string | null =>
  typeof value === 'string' && value.length > 0 && value.length <= max ? value : null;

/** When the account confirmed being 18 or older, if it says. */
export const adultOf = (record: StoredRecord | undefined): string | null =>
  text(record?.adultConfirmedAt);

/** When the account's age step said under 18, if it did. */
export const blockedOf = (record: StoredRecord | undefined): string | null =>
  text(record?.ageBlockedAt);

/**
 * How the account set the app up, read defensively: anything out of shape counts as not chosen,
 * so a stray value can't skip consent or onboarding. Null when nothing was ever saved.
 */
export function setupOf(record: StoredRecord | undefined): AccountSetup | null {
  if (!record) {
    return null;
  }
  const consent = record.privacyConsent as { version?: unknown; acceptedAt?: unknown } | null;
  const version = text(consent?.version);
  const acceptedAt = text(consent?.acceptedAt);
  const interests = Array.isArray(record.interests)
    ? record.interests
        .filter((id): id is Interest => typeof id === 'string' && id in INTERESTS)
        .slice(0, MAX_INTERESTS)
    : [];
  const supportMode = SUPPORT_MODES.includes(record.supportMode as SupportMode)
    ? (record.supportMode as SupportMode)
    : null;
  const setup: AccountSetup = {
    privacyConsent: version && acceptedAt ? { version, acceptedAt } : null,
    safetyAcknowledgedAt: text(record.safetyAcknowledgedAt),
    completedAt: text(record.onboardingCompletedAt),
    interests,
    supportMode,
  };
  const empty =
    !setup.privacyConsent &&
    !setup.safetyAcknowledgedAt &&
    !setup.completedAt &&
    interests.length === 0 &&
    !supportMode;
  return empty ? null : setup;
}

/** The settings the account keeps for every device, or null when it has none. */
export const preferencesOf = (record: StoredRecord | undefined): SyncedPreferences | null =>
  syncedPreferencesOf(record?.preferences);

/** The changes, in the record's own field names. Fields not being changed are left out. */
export function storedChanges(changes: AccountRecordChanges): StoredRecord {
  const stored: StoredRecord = {};
  if (changes.adultConfirmedAt !== undefined) {
    stored.adultConfirmedAt = changes.adultConfirmedAt;
  }
  if (changes.ageBlockedAt !== undefined) {
    stored.ageBlockedAt = changes.ageBlockedAt;
  }
  if (changes.privacyConsent !== undefined) {
    stored.privacyConsent = changes.privacyConsent;
  }
  if (changes.safetyAcknowledgedAt !== undefined) {
    stored.safetyAcknowledgedAt = changes.safetyAcknowledgedAt;
  }
  if (changes.completedAt !== undefined) {
    stored.onboardingCompletedAt = changes.completedAt;
  }
  if (changes.interests !== undefined) {
    stored.interests = changes.interests.slice(0, MAX_INTERESTS);
  }
  if (changes.supportMode !== undefined) {
    stored.supportMode = changes.supportMode;
  }
  if (changes.preferences !== undefined) {
    stored.preferences = changes.preferences;
  }
  if (changes.plusRequestedAt !== undefined) {
    stored.plusRequestedAt = changes.plusRequestedAt;
  }
  return stored;
}

/**
 * Everything "Delete everything" clears from the record, settings and a request for Plus
 * included. The age outcome stays with the account.
 */
export const CLEARED_SETUP: StoredRecord = {
  privacyConsent: null,
  safetyAcknowledgedAt: null,
  onboardingCompletedAt: null,
  interests: [],
  supportMode: null,
  preferences: null,
  plusRequestedAt: null,
};

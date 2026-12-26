import type { SyncedEntries } from '@/domain/sync/history';

/**
 * The account's key to its history, as the account keeps it: sealed with the person's recovery
 * key, so it can only be opened by someone who has that. `keyId` says which key it is, so a phone
 * notices when another one started over with a new key.
 */
export type AccountKey = { keyId: string; sealed: string };

/** An opened history key. It never leaves the phone unsealed. */
export interface HistoryLock {
  readonly keyId: string;
  /** A name for an entry that's the same on every phone and says nothing about it. */
  nameOf(key: string): Promise<string>;
  /** Encrypts an entry's text for the account, bound to its name. */
  seal(name: string, text: string): Promise<string>;
  /** Decrypts it again, or null if it doesn't open with this key under this name. */
  open(name: string, data: string): Promise<string | null>;
}

/** Making, opening and keeping history keys on this phone. */
export interface HistoryKeys {
  /** A new history key and the recovery key that opens it. Nothing is kept or sent yet. */
  create(uid: string): Promise<{ lock: HistoryLock; recoveryKey: string; key: AccountKey }>;
  /** Opens the account's key with a recovery key the person typed, or null if it doesn't fit. */
  unseal(uid: string, key: AccountKey, recoveryKey: string): Promise<HistoryLock | null>;
  /** Keeps an opened key, and its recovery key so Settings can show it again, on this phone. */
  keep(uid: string, lock: HistoryLock, recoveryKey: string): Promise<void>;
  /** The key this phone keeps for the account, if any. */
  kept(uid: string): Promise<{ lock: HistoryLock; recoveryKey: string } | null>;
  forget(): Promise<void>;
}

/** One stored entry: its name, and its sealed text, or null once it's been deleted. */
export type RemoteItem = { name: string; data: string | null };

/**
 * The signed-in account's history on the server. It only ever sees names and sealed text. Every
 * method throws when the account can't be reached.
 */
export interface HistoryRemote {
  readKey(): Promise<AccountKey | null>;
  /**
   * Saves the account's key, only if the key there is still `replacing` (null: there's none), so
   * two phones can't each make one. Says whether it was saved.
   */
  writeKey(key: AccountKey, replacing: string | null): Promise<boolean>;
  /** Entries stored since `cursor` (null: all of them), and the cursor to ask from next time. */
  changes(cursor: string | null): Promise<{ items: RemoteItem[]; cursor: string | null }>;
  /** Stores these, all or none. */
  write(items: RemoteItem[]): Promise<void>;
  /** Deletes the key, then every entry. */
  wipe(): Promise<void>;
}

/** What this phone has sent and taken in, for the account and key it was for. */
export type SyncLedger = {
  uid: string;
  keyId: string;
  cursor: string | null;
  synced: SyncedEntries;
};

/** Where the ledger is kept, encrypted, on this phone. */
export interface SyncLedgerStore {
  load(): Promise<SyncLedger | null>;
  save(ledger: SyncLedger): Promise<void>;
  clear(): Promise<void>;
}

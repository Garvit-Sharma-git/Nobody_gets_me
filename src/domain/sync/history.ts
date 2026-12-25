import type { Call } from '@/domain/calls/types';
import type { Reflection } from '@/domain/cards/types';

/**
 * Someone's history on every device: their saved chats (each card with its conversation) and
 * their calls, kept with their account end to end encrypted, so only their phones can read them.
 * These are the rules for what's sent and how two phones' copies come together; the phone does
 * the encrypting (see `application/sync/history-sync.ts`).
 */

/** One saved chat or call, as it's sent. */
export type HistoryEntry = { kind: 'card'; item: Reflection } | { kind: 'call'; item: Call };

export type HistoryKind = HistoryEntry['kind'];

/** Names an entry the same way on every phone. Never sent as it is: see `HistoryLock.nameOf`. */
export const entryKey = (kind: HistoryKind, id: string) => `${kind}:${id}`;

/**
 * The entry as every phone keeps it. A reminder's notification belongs to the phone that set it,
 * so only its time is sent, and a call still going on isn't sent until it ends.
 */
export function forSync(entry: HistoryEntry): HistoryEntry | null {
  if (entry.kind === 'call') {
    return entry.item.endedAt ? entry : null;
  }
  const { reminder } = entry.item;
  return reminder?.notificationId
    ? { kind: 'card', item: { ...entry.item, reminder: { ...reminder, notificationId: null } } }
    : entry;
}

/** What's sent for an entry: its kind and the item, as text. */
export const entryText = (entry: HistoryEntry) => JSON.stringify(entry);

/**
 * A short fingerprint of an entry's text, to tell whether it changed since it was last sent. Two
 * 32-bit FNV-1a hashes with different seeds; it never leaves the phone.
 */
export function fingerprint(text: string): string {
  let a = 0x811c9dc5;
  let b = 0x01000193 ^ text.length;
  for (let index = 0; index < text.length; index += 1) {
    const code = text.charCodeAt(index);
    a = Math.imul(a ^ code, 0x01000193) >>> 0;
    b = Math.imul(b ^ code, 0x5bd1e995) >>> 0;
  }
  return a.toString(36) + b.toString(36);
}

const isText = (value: unknown, max = 200): value is string =>
  typeof value === 'string' && value.length > 0 && value.length <= max;

/** An entry from another phone, or null if it isn't one this version understands. */
export function parseEntry(text: string): HistoryEntry | null {
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch {
    return null;
  }
  const { kind, item } = (value ?? {}) as { kind?: unknown; item?: Record<string, unknown> };
  if (!item || typeof item !== 'object' || !isText(item.id)) {
    return null;
  }
  if (kind === 'card' && isText(item.savedAt) && Array.isArray(item.lines)) {
    return { kind, item: item as unknown as Reflection };
  }
  if (kind === 'call' && isText(item.startedAt) && Array.isArray(item.lines)) {
    return { kind, item: item as unknown as Call };
  }
  return null;
}

/** What this phone last sent or took in for each entry, by key. */
export type SyncedEntries = Record<string, { name: string; print: string }>;

/** An entry on this phone, ready to compare. */
export type LocalEntry = { key: string; print: string; entry: HistoryEntry };

/** A change from the account: an entry, or one deleted on another phone (`entry` null). */
export type RemoteChange =
  { name: string; entry: HistoryEntry; print: string } | { name: string; entry: null };

/**
 * Brings the account's changes into this phone's copy. An entry changed on this phone since it
 * was last sent is kept as it is here, and sent again; anything else from the account wins. An
 * entry deleted here stays deleted, and one deleted elsewhere goes, unless it changed here since.
 */
export function mergeRemote(
  local: Map<string, LocalEntry>,
  synced: SyncedEntries,
  changes: RemoteChange[],
): { take: HistoryEntry[]; drop: { kind: HistoryKind; id: string }[]; synced: SyncedEntries } {
  const next: SyncedEntries = { ...synced };
  const take = new Map<string, HistoryEntry>();
  const drop = new Map<string, { kind: HistoryKind; id: string }>();
  const keyOfName = new Map(Object.entries(synced).map(([key, { name }]) => [name, key]));

  for (const change of changes) {
    if (change.entry === null) {
      const key = keyOfName.get(change.name);
      const known = key ? next[key] : undefined;
      if (!key || !known) {
        continue;
      }
      const mine = local.get(key);
      if (!mine) {
        delete next[key];
      } else if (mine.print === known.print) {
        drop.set(key, { kind: mine.entry.kind, id: mine.entry.item.id });
        take.delete(key);
        local.delete(key);
        delete next[key];
      }
      continue;
    }
    const key = entryKey(change.entry.kind, change.entry.item.id);
    const mine = local.get(key);
    const known = next[key];
    keyOfName.set(change.name, key);
    if (!mine) {
      // Deleted on this phone and not yet sent: it stays deleted.
      if (!known) {
        take.set(key, change.entry);
        local.set(key, { key, print: change.print, entry: change.entry });
        next[key] = { name: change.name, print: change.print };
      }
    } else if (mine.print === change.print) {
      next[key] = { name: change.name, print: change.print };
    } else if (known && mine.print === known.print) {
      take.set(key, change.entry);
      local.set(key, { key, print: change.print, entry: change.entry });
      next[key] = { name: change.name, print: change.print };
    }
  }
  return { take: [...take.values()], drop: [...drop.values()], synced: next };
}

/** What this phone has to send: entries new or changed here, and those deleted here. */
export function pendingChanges(
  local: Map<string, LocalEntry>,
  synced: SyncedEntries,
): { send: LocalEntry[]; bury: string[] } {
  const send = [...local.values()].filter((entry) => synced[entry.key]?.print !== entry.print);
  const bury = Object.keys(synced).filter((key) => !local.has(key));
  return { send, bury };
}

/** The list with this item in it, in place of one with its id, newest first. */
export function placed<T extends { id: string }>(
  list: T[],
  item: T,
  dateOf: (item: T) => string,
): T[] {
  if (list.some((existing) => existing.id === item.id)) {
    return list.map((existing) => (existing.id === item.id ? item : existing));
  }
  return [...list, item].sort((a, b) => dateOf(b).localeCompare(dateOf(a)));
}

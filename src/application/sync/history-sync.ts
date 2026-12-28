import type {
  HistoryKeys,
  HistoryLock,
  HistoryRemote,
  RemoteItem,
  SyncLedger,
  SyncLedgerStore,
} from '@/application/ports/history-sync';
import type { ReminderScheduler } from '@/application/ports/reminder-scheduler';
import type { CallsState, CardsState, Port } from '@/application/ports/state';
import {
  entryKey,
  entryText,
  fingerprint,
  forSync,
  type HistoryEntry,
  type HistoryKind,
  type LocalEntry,
  mergeRemote,
  parseEntry,
  pendingChanges,
  type RemoteChange,
  type SyncedEntries,
} from '@/domain/sync/history';
import { normalizeRecoveryKey } from '@/domain/sync/recovery-key';

/**
 * Where this phone stands with the account's history:
 * - `unavailable`: nobody's signed in with the app open, or there's no backend.
 * - `checking`: asking the account.
 * - `off`: the account doesn't keep a history; this phone's stays on this phone.
 * - `needs-key`: the account keeps one, and this phone needs the recovery key to open it.
 * - `on`: this phone and the account keep each other up to date.
 * - `unreachable`: the account couldn't be asked.
 */
export type HistoryStatus = 'unavailable' | 'checking' | 'off' | 'needs-key' | 'on' | 'unreachable';

type Watched<State> = Port<State> & { subscribe: (listener: () => void) => () => void };

/** The most an entry may be once sealed, to fit in one stored document. Larger stays here. */
export const MAX_SEALED = 900_000;
/** How long after a change on this phone it's sent, so a burst of changes goes together. */
export const SEND_AFTER_MS = 2_000;
/** Coming back to the app looks for changes from other phones at most this often. */
export const LOOK_EVERY_MS = 30_000;

/**
 * Keeps someone's saved chats and calls the same on every phone they log in on, end to end
 * encrypted: entries are sealed on the phone with a key the account keeps only sealed with the
 * person's recovery key, so the server never sees what's in them.
 *
 * Only what's settled is sent: a saved card, and a call once it's ended. A change here is sent a
 * moment later; changes from other phones are looked for when the app opens or comes back. The
 * person turns it on once, and enters the recovery key once on each new phone.
 */
export function createHistorySync(deps: {
  /** Null when there's no backend: the history stays on each phone. */
  remote: HistoryRemote | null;
  keys: HistoryKeys;
  ledger: SyncLedgerStore;
  cards: Watched<CardsState>;
  calls: Watched<CallsState>;
  scheduler: Pick<ReminderScheduler, 'cancelRevisit'>;
  /**
   * Resolves once the saved cards and calls have been read from the phone, and anything still
   * clearing it, such as after logging out, has finished: otherwise that clearing could remove
   * what's just been brought in, and the next pass would take it as deleted.
   */
  loaded: () => Promise<void>;
  /**
   * Resolves once what was just put in the saved cards and calls is written to the phone. The
   * ledger waits for it: an entry it calls synced but the phone never kept would look deleted
   * here next time, and be deleted from the account.
   */
  stored?: () => Promise<void>;
}) {
  const { remote, keys, cards, calls } = deps;
  const listeners = new Set<() => void>();
  let status: HistoryStatus = 'unavailable';
  let uid: string | null = null;
  let lock: HistoryLock | null = null;
  let recoveryKey: string | null = null;
  let ledger: SyncLedger | null = null;
  /** A key made for turning it on or starting over, until the person says they've saved it. */
  let draft: Awaited<ReturnType<HistoryKeys['create']>> | null = null;
  /** Each start, pause or loss of the key; work from an earlier turn changes nothing. */
  let turn = 0;
  let applying = false;
  let unwatch: (() => void) | null = null;
  let timer: ReturnType<typeof setTimeout> | null = null;
  let running: Promise<void> | null = null;
  let again: 'send' | 'look' | null = null;
  let lookedAt = 0;
  /** Each item's entry as sent and its fingerprint, worked out once per version of it. */
  const prepared = new WeakMap<object, { entry: HistoryEntry; print: string } | null>();

  function set(next: HistoryStatus) {
    if (status !== next) {
      status = next;
      listeners.forEach((listener) => listener());
    }
  }

  function localEntries(): Map<string, LocalEntry> {
    const entries = new Map<string, LocalEntry>();
    const add = (item: object, make: () => HistoryEntry) => {
      if (!prepared.has(item)) {
        const entry = forSync(make());
        prepared.set(item, entry ? { entry, print: fingerprint(entryText(entry)) } : null);
      }
      const ready = prepared.get(item);
      if (ready) {
        const key = entryKey(ready.entry.kind, ready.entry.item.id);
        entries.set(key, { key, ...ready });
      }
    };
    for (const item of cards.getState().reflections) {
      add(item, () => ({ kind: 'card', item }));
    }
    for (const item of calls.getState().calls) {
      add(item, () => ({ kind: 'call', item }));
    }
    return entries;
  }

  /** The account's changes, opened. Anything that doesn't open with this key is left out. */
  async function opened(items: RemoteItem[], key: HistoryLock): Promise<RemoteChange[]> {
    const changes: RemoteChange[] = [];
    for (const item of items) {
      if (item.data === null) {
        changes.push({ name: item.name, entry: null });
        continue;
      }
      const text = await key.open(item.name, item.data);
      const parsed = text ? parseEntry(text) : null;
      const entry = parsed ? forSync(parsed) : null;
      if (entry && (await key.nameOf(entryKey(entry.kind, entry.item.id))) === item.name) {
        changes.push({ name: item.name, entry, print: fingerprint(entryText(entry)) });
      }
    }
    return changes;
  }

  function scheduledFor(id: string): string | null {
    return (
      cards.getState().reflections.find((reflection) => reflection.id === id)?.reminder
        ?.notificationId ?? null
    );
  }

  /**
   * Brings changes from other phones onto this one. A reminder this phone set stays set while its
   * time is the same; otherwise it's cancelled here, as it would be if the change were made here.
   */
  function apply(take: HistoryEntry[], drop: { kind: HistoryKind; id: string }[]) {
    applying = true;
    try {
      for (const entry of take) {
        if (entry.kind === 'call') {
          calls.getState().put(entry.item);
          continue;
        }
        const mine = cards.getState().reflections.find((item) => item.id === entry.item.id);
        const scheduled = scheduledFor(entry.item.id);
        const same = scheduled !== null && entry.item.reminder?.at === mine?.reminder?.at;
        if (scheduled && !same) {
          void deps.scheduler.cancelRevisit(scheduled);
        }
        cards
          .getState()
          .put(same && mine ? { ...entry.item, reminder: mine.reminder } : entry.item);
      }
      for (const { kind, id } of drop) {
        if (kind === 'card') {
          void deps.scheduler.cancelRevisit(scheduledFor(id));
          cards.getState().remove(id);
        } else {
          calls.getState().remove(id);
        }
      }
    } finally {
      applying = false;
    }
  }

  async function ledgerFor(id: string, keyId: string): Promise<SyncLedger> {
    const saved = await deps.ledger.load().catch(() => null);
    return saved && saved.uid === id && saved.keyId === keyId
      ? saved
      : { uid: id, keyId, cursor: null, synced: {} };
  }

  /** This phone no longer has the key: another phone started over, or turned it off. */
  async function forgetHere(next: HistoryStatus): Promise<void> {
    turn += 1;
    stopWatching();
    lock = null;
    recoveryKey = null;
    ledger = null;
    await keys.forget().catch(() => {});
    await deps.ledger.clear().catch(() => {});
    set(next);
  }

  /** One pass: what changed elsewhere comes in, then what changed here goes out. */
  async function pass(look: boolean): Promise<void> {
    const mine = turn;
    const key = lock;
    const id = uid;
    if (!remote || !key || !id || status !== 'on') {
      return;
    }
    await deps.loaded();
    if (mine !== turn) {
      return;
    }
    ledger ??= await ledgerFor(id, key.keyId);
    if (mine !== turn) {
      return;
    }
    const local = localEntries();
    if (!look) {
      const { send, bury } = pendingChanges(local, ledger.synced);
      if (send.length === 0 && bury.length === 0) {
        return;
      }
    }

    const account = await remote.readKey();
    if (mine !== turn) {
      return;
    }
    if (!account || account.keyId !== key.keyId) {
      await forgetHere(account ? 'needs-key' : 'off');
      return;
    }
    const { items, cursor } = await remote.changes(ledger.cursor);
    const changes = await opened(items, key);
    if (mine !== turn) {
      return;
    }
    const merged = mergeRemote(local, ledger.synced, changes);
    apply(merged.take, merged.drop);
    ledger = { ...ledger, cursor: cursor ?? ledger.cursor, synced: merged.synced };

    const { send, bury } = pendingChanges(local, ledger.synced);
    const outgoing: RemoteItem[] = [];
    const sent: SyncedEntries = {};
    for (const entry of send) {
      const name = await key.nameOf(entry.key);
      const data = await key.seal(name, entryText(entry.entry));
      if (data.length <= MAX_SEALED) {
        outgoing.push({ name, data });
        sent[entry.key] = { name, print: entry.print };
      }
    }
    for (const gone of bury) {
      outgoing.push({ name: ledger.synced[gone].name, data: null });
    }
    if (outgoing.length > 0) {
      await remote.write(outgoing);
    }
    if (mine !== turn) {
      return;
    }
    const synced = { ...ledger.synced, ...sent };
    for (const gone of bury) {
      delete synced[gone];
    }
    ledger = { ...ledger, synced };
    await deps.stored?.();
    if (mine !== turn) {
      return;
    }
    await deps.ledger.save(ledger);
  }

  /** One pass at a time; a change during one gets a pass of its own straight after. */
  function run(kind: 'send' | 'look'): Promise<void> {
    if (running) {
      again = again === 'look' || kind === 'look' ? 'look' : 'send';
      return running;
    }
    running = pass(kind === 'look')
      // Offline, say: it's tried again with the next change, or when the app comes back.
      .catch(() => {})
      .finally(() => {
        running = null;
        const next = again;
        again = null;
        if (next) {
          void run(next);
        }
      });
    return running;
  }

  function stopWatching() {
    unwatch?.();
    unwatch = null;
  }

  function watchStores() {
    stopWatching();
    const changed = () => {
      if (applying || status !== 'on') {
        return;
      }
      if (timer) {
        clearTimeout(timer);
      }
      timer = setTimeout(() => {
        timer = null;
        void run('send');
      }, SEND_AFTER_MS);
    };
    const stopCards = cards.subscribe(changed);
    const stopCalls = calls.subscribe(changed);
    unwatch = () => {
      stopCards();
      stopCalls();
      if (timer) {
        clearTimeout(timer);
        timer = null;
      }
    };
  }

  function open(key: HistoryLock, recovery: string) {
    lock = key;
    recoveryKey = recovery;
    ledger = null;
    set('on');
    watchStores();
    lookedAt = Date.now();
    void run('look');
  }

  async function check(): Promise<void> {
    const mine = turn;
    const id = uid;
    if (!remote || !id) {
      return;
    }
    set('checking');
    try {
      await deps.loaded();
      const account = await remote.readKey();
      const kept = await keys.kept(id);
      if (mine !== turn) {
        return;
      }
      if (kept && account && kept.lock.keyId === account.keyId) {
        open(kept.lock, kept.recoveryKey);
      } else if (kept) {
        await forgetHere(account ? 'needs-key' : 'off');
      } else {
        set(account ? 'needs-key' : 'off');
      }
    } catch {
      if (mine === turn) {
        set('unreachable');
      }
    }
  }

  function pause() {
    turn += 1;
    stopWatching();
    uid = null;
    lock = null;
    recoveryKey = null;
    ledger = null;
    draft = null;
    set('unavailable');
  }

  return {
    status: () => status,

    watch(listener: () => void): () => void {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },

    /** Signed in, with the app open: asks the account, and syncs if this phone has the key. */
    start(id: string): void {
      if (!remote || (uid === id && status !== 'unreachable')) {
        return;
      }
      pause();
      uid = id;
      void check();
    },

    /** Stops for now, keeping the key on this phone, such as while onboarding is open again. */
    pause,

    /** Asks the account again, after it couldn't be reached. */
    retry(): void {
      if (uid && status === 'unreachable') {
        turn += 1;
        void check();
      }
    },

    /** Coming back to the app: looks for changes from other phones, now and then. */
    look(): void {
      if (status === 'on' && Date.now() - lookedAt >= LOOK_EVERY_MS) {
        lookedAt = Date.now();
        void run('look');
      }
    },

    /** Waits for any pass in progress, and sends what's waiting. For tests and leaving. */
    async flush(): Promise<void> {
      if (timer) {
        clearTimeout(timer);
        timer = null;
        await run('send');
      }
      await running;
    },

    /** The recovery key, for Settings to show again on a phone that has it. */
    recoveryKey: () => recoveryKey,

    /**
     * Makes a new key, to turn the history on or to start over without the old one, and returns
     * the recovery key to show. Nothing's saved until `confirm`.
     */
    async prepare(): Promise<string | null> {
      if (!remote || !uid) {
        return null;
      }
      draft = await keys.create(uid);
      return draft.recoveryKey;
    },

    /**
     * The person has saved the recovery key: the account keeps the new key, and this phone's
     * history goes up. Starting over deletes the history the old key sealed, which nothing can
     * open any more. "taken" when another phone turned it on first: this one then needs that key.
     */
    async confirm(): Promise<'on' | 'taken' | 'unreachable'> {
      const id = uid;
      const made = draft;
      const mine = turn;
      if (!remote || !id || !made) {
        return 'unreachable';
      }
      try {
        if (status === 'needs-key') {
          await remote.wipe();
        }
        if (!(await remote.writeKey(made.key, null))) {
          draft = null;
          void check();
          return 'taken';
        }
        if (mine !== turn) {
          return 'unreachable';
        }
        await keys.keep(id, made.lock, made.recoveryKey);
        await deps.ledger.clear();
        draft = null;
        open(made.lock, made.recoveryKey);
        return 'on';
      } catch {
        return 'unreachable';
      }
    },

    /** Opens the account's history on this phone with the recovery key the person typed. */
    async restore(typed: string): Promise<'on' | 'wrong-key' | 'unreachable'> {
      const id = uid;
      const mine = turn;
      const recovery = normalizeRecoveryKey(typed);
      if (!remote || !id) {
        return 'unreachable';
      }
      if (!recovery) {
        return 'wrong-key';
      }
      try {
        const account = await remote.readKey();
        if (!account) {
          void check();
          return 'unreachable';
        }
        const key = await keys.unseal(id, account, recovery);
        if (!key) {
          return 'wrong-key';
        }
        if (mine !== turn) {
          return 'unreachable';
        }
        await keys.keep(id, key, recovery);
        await deps.ledger.clear();
        open(key, recovery);
        return 'on';
      } catch {
        return 'unreachable';
      }
    },

    /**
     * Removes the history from the account: its key first, so nothing left can be opened, then
     * every entry. This phone keeps its own copy. Throws if the account can't be reached; then
     * this phone asks the account again.
     */
    async wipe(): Promise<void> {
      if (!remote) {
        return;
      }
      turn += 1;
      stopWatching();
      try {
        await remote.wipe();
      } catch (error) {
        turn += 1;
        void check();
        throw error;
      }
      await forgetHere(uid ? 'off' : 'unavailable');
    },

    /** Logging out: stops at once, before the phone is cleared, then forgets the key here. */
    async forgetThisPhone(): Promise<void> {
      pause();
      await keys.forget().catch(() => {});
      await deps.ledger.clear().catch(() => {});
    },
  };
}

export type HistorySync = ReturnType<typeof createHistorySync>;

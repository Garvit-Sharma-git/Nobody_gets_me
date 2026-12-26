import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  type QueryDocumentSnapshot,
  type QuerySnapshot,
  query,
  runTransaction,
  serverTimestamp,
  startAfter,
  Timestamp,
  where,
  writeBatch,
} from 'firebase/firestore';

import type { AccountKey, HistoryRemote, RemoteItem } from '@/application/ports/history-sync';
import { requireFirebase } from '@/infrastructure/backend/firebase';

/**
 * The account's history in Firestore, beside its record, where `firestore.rules` lets only the
 * account itself read or write it:
 * - `users/{uid}/vault/key`: the history key, sealed with the recovery key.
 * - `users/{uid}/history/{name}`: one sealed entry each, with when the server stored it. A deleted
 *   entry stays as a name with no data, so other phones learn it's gone.
 */

const PAGE = 300;
const BATCH = 400;
/** Past this, a write counts as failed; Firestore may still send it later, which is harmless. */
const CONFIRM_WITHIN_MS = 20_000;

function signedIn() {
  const { auth, db } = requireFirebase();
  const user = auth.currentUser;
  if (!user) {
    throw new Error('not signed in');
  }
  return { db, uid: user.uid };
}

const keyDoc = () => {
  const { db, uid } = signedIn();
  return doc(db, 'users', uid, 'vault', 'key');
};

const entries = () => {
  const { db, uid } = signedIn();
  return collection(db, 'users', uid, 'history');
};

function confirmed<T>(write: Promise<T>): Promise<T> {
  return Promise.race([
    write,
    new Promise<never>((_, reject) =>
      setTimeout(() => reject(new Error('unconfirmed')), CONFIRM_WITHIN_MS),
    ),
  ]);
}

function keyOf(data: Record<string, unknown> | undefined): AccountKey | null {
  return typeof data?.keyId === 'string' && typeof data.sealed === 'string'
    ? { keyId: data.keyId, sealed: data.sealed }
    : null;
}

/** A cursor is the server time of the last entry seen, to the nanosecond. */
const cursorOf = (time: Timestamp) => `${time.seconds}.${time.nanoseconds}`;

function timeOf(cursor: string | null): Timestamp {
  const [seconds, nanoseconds] = (cursor ?? '0.0').split('.').map(Number);
  return Number.isFinite(seconds) && Number.isFinite(nanoseconds)
    ? new Timestamp(seconds, nanoseconds)
    : new Timestamp(0, 0);
}

export const firebaseHistoryRemote: HistoryRemote = {
  async readKey() {
    return keyOf((await getDoc(keyDoc())).data());
  },

  async writeKey(key, replacing) {
    const { db } = signedIn();
    const ref = keyDoc();
    return confirmed(
      runTransaction(db, async (transaction) => {
        const current = keyOf((await transaction.get(ref)).data());
        if ((current?.keyId ?? null) !== replacing) {
          return false;
        }
        transaction.set(ref, { ...key, createdAt: serverTimestamp() });
        return true;
      }),
    );
  },

  async changes(cursor) {
    const items: RemoteItem[] = [];
    let last = timeOf(cursor);
    let after: QueryDocumentSnapshot | null = null;
    for (;;) {
      const page: QuerySnapshot = await getDocs(
        query(
          entries(),
          where('syncedAt', '>', timeOf(cursor)),
          orderBy('syncedAt'),
          ...(after ? [startAfter(after)] : []),
          limit(PAGE),
        ),
      );
      for (const snapshot of page.docs) {
        const data = snapshot.data();
        items.push({ name: snapshot.id, data: typeof data.data === 'string' ? data.data : null });
        if (data.syncedAt instanceof Timestamp) {
          last = data.syncedAt;
        }
      }
      if (page.docs.length < PAGE) {
        break;
      }
      after = page.docs[page.docs.length - 1];
    }
    return { items, cursor: items.length > 0 ? cursorOf(last) : cursor };
  },

  async write(items) {
    const { db } = signedIn();
    const collectionRef = entries();
    for (let start = 0; start < items.length; start += BATCH) {
      const batch = writeBatch(db);
      for (const { name, data } of items.slice(start, start + BATCH)) {
        batch.set(doc(collectionRef, name), { data, syncedAt: serverTimestamp() });
      }
      await confirmed(batch.commit());
    }
  },

  async wipe() {
    const { db } = signedIn();
    await confirmed(deleteDoc(keyDoc()));
    for (;;) {
      const page: QuerySnapshot = await getDocs(query(entries(), limit(BATCH)));
      if (page.empty) {
        return;
      }
      const batch = writeBatch(db);
      page.docs.forEach((snapshot) => batch.delete(snapshot.ref));
      await confirmed(batch.commit());
    }
  },
};

import type { AccountRecord } from '@/application/ports/account-record';
import type { AuthService } from '@/application/ports/auth';
import type { HistoryRemote } from '@/application/ports/history-sync';
import { demoAccountRecord, demoAuth } from '@/infrastructure/auth/demo-auth';
import { firebaseAccountRecord } from '@/infrastructure/auth/firebase-account-record';
import { firebaseAuth } from '@/infrastructure/auth/firebase-auth';
import { isFirebaseConfigured } from '@/infrastructure/backend/env';
import { demoHistoryFor, demoHistoryRemote } from '@/infrastructure/sync/demo-history-remote';
import { firebaseHistoryRemote } from '@/infrastructure/sync/firebase-history-remote';

/** Real accounts once Firebase is configured; until then, a clearly labelled demo. */
export const auth: AuthService = isFirebaseConfigured ? firebaseAuth : demoAuth;

/** The signed-in account's own record, beside the account itself. */
export const accountRecord: AccountRecord = isFirebaseConfigured
  ? firebaseAccountRecord
  : demoAccountRecord;

/** The account's end-to-end encrypted history, beside its record. */
export const historyRemote: HistoryRemote = isFirebaseConfigured
  ? firebaseHistoryRemote
  : demoHistoryRemote;

demoHistoryFor(() => auth.user()?.id ?? null);

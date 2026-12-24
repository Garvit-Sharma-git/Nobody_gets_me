import type { AccountRecord } from '@/application/ports/account-record';
import type { AuthService } from '@/application/ports/auth';
import { demoAccountRecord, demoAuth } from '@/infrastructure/auth/demo-auth';
import { firebaseAccountRecord } from '@/infrastructure/auth/firebase-account-record';
import { firebaseAuth } from '@/infrastructure/auth/firebase-auth';
import { isFirebaseConfigured } from '@/infrastructure/backend/env';

/** Real accounts once Firebase is configured; until then, a clearly labelled demo. */
export const auth: AuthService = isFirebaseConfigured ? firebaseAuth : demoAuth;

/** The signed-in account's own record, beside the account itself. */
export const accountRecord: AccountRecord = isFirebaseConfigured
  ? firebaseAccountRecord
  : demoAccountRecord;

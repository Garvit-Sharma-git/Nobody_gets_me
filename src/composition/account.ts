import type { AccountRecord } from '@/application/ports/account-record';
import type { AuthService } from '@/application/ports/auth';
import type { HeldElsewhere } from '@/application/ports/personal-data';
import { demoAccountRecord, demoAuth } from '@/infrastructure/auth/demo-auth';
import { firebaseAccountRecord } from '@/infrastructure/auth/firebase-account-record';
import { firebaseAuth } from '@/infrastructure/auth/firebase-auth';
import { demoHeld, firebaseHeld } from '@/infrastructure/auth/held-elsewhere';
import { isFirebaseConfigured } from '@/infrastructure/backend/env';

/** Real accounts once Firebase is configured; until then, a clearly labelled demo. */
export const auth: AuthService = isFirebaseConfigured ? firebaseAuth : demoAuth;

/** The signed-in account's own record, beside the account itself. */
export const accountRecord: AccountRecord = isFirebaseConfigured
  ? firebaseAccountRecord
  : demoAccountRecord;

/** What's held about the account away from this phone, for the person's own copy. */
export const heldElsewhere: HeldElsewhere = isFirebaseConfigured ? firebaseHeld : demoHeld;

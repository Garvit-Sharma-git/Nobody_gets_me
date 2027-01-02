import type { AdminAccounts } from '@/application/ports/admin';
import { demoAdmin, workerAdmin } from '@/infrastructure/admin/worker-admin';
import { isFirebaseConfigured } from '@/infrastructure/backend/env';

export type { AdminAnswer } from '@/application/ports/admin';

/** The owner's list of accounts. Only the AI Worker decides who may see it. */
export const adminAccounts: AdminAccounts = isFirebaseConfigured ? workerAdmin : demoAdmin;

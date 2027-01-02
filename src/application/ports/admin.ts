import type { AdminOverview } from '@/domain/admin/overview';

export type AdminAnswer =
  | { kind: 'ok'; overview: AdminOverview }
  /** Not one of the owner's admin accounts, or nobody is signed in. */
  | { kind: 'not-admin' }
  /** An admin, but the server has no key to read the accounts with yet. */
  | { kind: 'not-set-up' }
  | { kind: 'unavailable' };

/** The owner's list of accounts, from the AI Worker, which decides who may see it. */
export interface AdminAccounts {
  load(): Promise<AdminAnswer>;
}

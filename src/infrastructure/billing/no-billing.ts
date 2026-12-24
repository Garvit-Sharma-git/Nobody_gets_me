import type { Billing } from '@/application/ports/billing';

/**
 * Billing before a store is connected. Nobody can buy Plus yet, so nobody has it: buying says so
 * plainly, charges nothing and grants nothing. Swap this for a store adapter (planned: RevenueCat,
 * see docs/plans.md) in `composition/billing.ts`; no screen needs to change.
 */
export const noBilling: Billing = {
  available: false,
  entitlement: () => 'free',
  watch: () => () => {},
  refresh: async () => {},
  purchase: async () => ({ ok: false, reason: 'unavailable' }),
};

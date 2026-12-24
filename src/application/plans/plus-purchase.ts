import type { Billing, Entitlement, PurchaseResult } from '@/application/ports/billing';
import type { PlanId } from '@/domain/plans/plans';

/**
 * Buying Plus, behind the product switch. While purchases are off, nothing reaches the billing
 * provider: no checkout opens, and everyone is on Free. The screens hide every way in as well;
 * this is the second lock, so a stray call can never start a purchase.
 */
export function createPlusPurchase({ billing, enabled }: { billing: Billing; enabled: boolean }) {
  return {
    enabled,
    /** The plan the store vouches for, or Free while purchases are off. */
    entitlement(): Entitlement {
      return enabled ? billing.entitlement() : 'free';
    },
    watch(listener: () => void): () => void {
      return enabled ? billing.watch(listener) : () => {};
    },
    async purchase(plan: PlanId): Promise<PurchaseResult> {
      if (!enabled) {
        return { ok: false, reason: 'unavailable' };
      }
      return billing.purchase(plan);
    },
  };
}

export type PlusPurchase = ReturnType<typeof createPlusPurchase>;

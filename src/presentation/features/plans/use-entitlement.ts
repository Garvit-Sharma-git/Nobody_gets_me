import { useCallback, useRef, useState, useSyncExternalStore } from 'react';

import { type PurchaseResult, plusPurchase } from '@/composition/billing';
import { ENABLE_PLUS_PURCHASES } from '@/config/features';
import type { PlanId } from '@/domain/plans/plans';

/** The plan the store has confirmed: "free" until it says otherwise, and while purchases are off. */
export function useEntitlement(): 'free' | 'plus' {
  return useSyncExternalStore(
    plusPurchase.watch,
    plusPurchase.entitlement,
    plusPurchase.entitlement,
  );
}

/** What a purchase that didn't grant Plus says, calmly, with Free always still there. */
export const PURCHASE_NOTES: Record<Exclude<PurchaseResult, { ok: true }>['reason'], string> = {
  unavailable: 'Plus isn’t available to buy yet, so nothing was charged. You can start with Free.',
  cancelled: 'No problem. Nothing was charged.',
  failed: 'That didn’t go through, and you weren’t charged. Try again, or keep going with Free.',
};

/**
 * Buying Plus: one checkout at a time, however often the button is tapped. Only the store's own
 * yes grants anything; every other ending leaves a plain note and the free plan as it was. While
 * purchases are off, it does nothing at all.
 */
export function usePurchase(onPlus: () => void) {
  const [buying, setBuying] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const inFlight = useRef(false);

  const buy = useCallback(
    async (plan: PlanId) => {
      if (!ENABLE_PLUS_PURCHASES || inFlight.current) {
        return;
      }
      inFlight.current = true;
      setBuying(true);
      setNote(null);
      let result: PurchaseResult;
      try {
        result = await plusPurchase.purchase(plan);
      } catch {
        result = { ok: false, reason: 'failed' };
      }
      inFlight.current = false;
      setBuying(false);
      if (result.ok) {
        onPlus();
      } else {
        setNote(PURCHASE_NOTES[result.reason]);
      }
    },
    [onPlus],
  );

  return { buying, note, buy };
}

import type { PlanId } from '@/domain/plans/plans';

/** The plan the store vouches for. Never a flag the phone sets for itself. */
export type Entitlement = 'free' | 'plus';

/**
 * How a purchase ended. Only `ok` grants anything, and only because the store says so.
 * - `cancelled`: the person closed the checkout. Nothing changes.
 * - `failed`: the store said no, such as a declined card. Nothing was charged.
 * - `unavailable`: no store is connected yet, so there's nothing to buy. Nothing was charged.
 */
export type PurchaseResult =
  { ok: true } | { ok: false; reason: 'cancelled' | 'failed' | 'unavailable' };

/**
 * Buying Plus, through the app store's own billing (planned: RevenueCat, which the AI Worker
 * also listens to, so the server knows who has Plus). The session limit is always enforced by the
 * AI Worker, so nothing here, and nothing on the phone, can give anyone more sessions.
 */
export interface Billing {
  /** False until a store is connected. Buying then says so plainly, and nothing is charged. */
  readonly available: boolean;
  /** The plan as the store last confirmed it. "free" until it has. */
  entitlement(): Entitlement;
  /** Calls `listener` whenever the confirmed plan changes. Returns a way to stop. */
  watch(listener: () => void): () => void;
  /** Asks the store for the plan again, such as after the app comes back to the front. */
  refresh(): Promise<void>;
  /** Opens the store's checkout for Plus. Resolves once the store has answered. */
  purchase(plan: PlanId): Promise<PurchaseResult>;
}

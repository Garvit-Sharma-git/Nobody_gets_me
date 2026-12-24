import type { Billing } from '@/application/ports/billing';
import { createPlusPurchase } from '@/application/plans/plus-purchase';
import { ENABLE_PLUS_PURCHASES } from '@/config/features';
import { noBilling } from '@/infrastructure/billing/no-billing';

/**
 * How Plus is bought. No store is connected yet, so this is the honest stand-in: Plus can't be
 * bought, nobody is told they have it, and nothing is charged. The session limit itself is always
 * enforced by the AI Worker, from what the store tells the server, never from the phone.
 */
export const billing: Billing = noBilling;

/** Every purchase and plan check goes through here, behind `ENABLE_PLUS_PURCHASES`. */
export const plusPurchase = createPlusPurchase({ billing, enabled: ENABLE_PLUS_PURCHASES });

export { ENABLE_PLUS_PURCHASES } from '@/config/features';
export type { Entitlement, PurchaseResult } from '@/application/ports/billing';

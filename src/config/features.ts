/**
 * Product switches, set at build time. Nothing here can be changed by a person using the app:
 * not in Settings, not by an address, not in storage.
 */

/**
 * Buying Plus. Off until a store is connected and the owner decides to launch subscriptions (see
 * docs/plans.md). While it's off, no plans, paywall, Unlock Plus or upgrade appears anywhere, a
 * link to a plans screen goes Home, and the billing provider is never asked for anything. The
 * Plus screens and billing code are kept, so turning this on is the only switch they need.
 */
export const ENABLE_PLUS_PURCHASES = false;

# Plans and billing

Free is 3 Clarity Sessions a month. Plus, once it launches, is $5.99 a month or $39.99 a year
(about $3.33 a month, 44% less than twelve months).

## Today: Plus purchases are off

`ENABLE_PLUS_PURCHASES = false` in `src/config/features.ts` is the only switch. It's set at build
time; nothing in Settings, an address or storage can change it. While it's off:

- No plans step in onboarding, no plans sheet, no paywall, and no Unlock Plus, Upgrade or
  Subscribe anywhere: not on Home, in the chat or in Settings (which shows only "Free · 3 of 3
  Clarity Sessions left this month", with nothing to tap).
- A link to a plans screen (`/plans`, `/onboarding/plus`) goes Home and shows nothing about plans:
  the routes are closed in their layouts, and the screens redirect too.
- Nothing reaches the billing provider: `application/plans/plus-purchase.ts` refuses a purchase and
  reports Free before asking it, so even a stray call can't start one.
- When the free sessions are used up, the chat says, exactly: "You’ve used your free Clarity
  Sessions. Your three Clarity Sessions for this month have been used. Your free allowance will
  become available again when your next monthly cycle begins." When the AI Worker's answer gave a
  reset date, the last sentence becomes "Your free Clarity Sessions will be available again on
  [date]." The app never works one out itself. The only two actions are **View saved Clarity
  Cards** and **Return to Home**. Saved cards and help stay open.

### What's kept, for later

Nothing about Plus is deleted. These stay in the code, with their tests (`__tests__/plus-preserved-test.tsx`
runs them with the switch on):

- the Plus screen (`src/app/onboarding/plus.tsx`), the plans sheet (`src/app/(app)/plans.tsx`) and
  the plan cards (`src/presentation/features/plans/components/plan-choice.tsx`);
- the paywall on a used-up month, behind the switch in `src/app/(app)/(tabs)/chat.tsx` and
  `src/presentation/features/reflect/use-start-session.ts`;
- the `Billing` port (`src/application/ports/billing.ts`), its stand-in adapter
  (`src/infrastructure/billing/no-billing.ts`), the purchase and entitlement hooks
  (`src/presentation/features/plans/use-entitlement.ts`) and the RevenueCat plan below.

Turning the switch on is the one change that brings them back, and only once a store is connected
and the owner has explicitly approved launching subscriptions.

## Where Plus will appear, once it launches

The owner's decision: **after someone's first completed real Clarity Session and Clarity Card**,
never during onboarding. That screen isn't built yet. Beyond that, plans appear when a new session
can't start, and from Settings. Never in the middle of a session, never on safety help, and saved
cards are never locked. Offer only what's built: today Plus only changes how many sessions there
are (`FREE_INCLUDES` and `PLUS_INCLUDES` in `src/domain/plans/plans.ts`).

## How the limit and Plus are enforced

Nothing on the phone can grant Plus or more sessions:

- **The session limit is the AI Worker's.** It counts sessions in D1 and refuses a new one with
  `free_limit_reached`, with the month's `resetsOn` (`worker/src/usage.ts`). Its `usage.plan`
  column is the only thing that lifts the limit, and only the server writes it. The phone's own
  count (`usePlansStore`) only decides what to show; when the server says the month is used up,
  the phone takes that in, with its date.
- **Buying goes through the `Billing` port**: `purchase()` opens the store's checkout and resolves
  to `ok`, `cancelled`, `failed` or `unavailable`; `entitlement()` is the plan the store last
  confirmed. Screens use it through `usePurchase` and `useEntitlement`, one checkout at a time.

## Connecting a store (not done yet)

The planned provider is RevenueCat, which the earlier FastAPI server already listened to
(`server/app/webhooks.py`). What's needed, before the owner turns the switch on:

1. **Store products.** A Plus subscription group in App Store Connect and Google Play Console, with
   monthly and yearly products, and an entitlement named `plus` in RevenueCat mapping both.
2. **RevenueCat keys.** The public SDK keys for iOS and Android (these are meant to be public) as
   `EXPO_PUBLIC_REVENUECAT_IOS_KEY` and `EXPO_PUBLIC_REVENUECAT_ANDROID_KEY`.
3. **The app adapter.** `npx expo install react-native-purchases`, then an
   `infrastructure/billing/revenuecat-billing.ts` implementing `Billing`: `Purchases.configure` with
   the Firebase uid as the app user id, `purchasePackage` for `purchase()` (a user-cancelled error
   is `cancelled`), and `customerInfo.entitlements.active.plus` for `entitlement()`, refreshed with
   `addCustomerInfoUpdateListener`. Swap it in `composition/billing.ts`. It needs a development
   build; Expo Go can't buy. The web app has no store, so it keeps `noBilling` (or a web checkout
   later).
4. **The server side.** A `POST /revenuecat` endpoint on the AI Worker that checks RevenueCat's
   webhook authorization header (a new Worker secret), and sets `usage.plan` to `plus` on
   `INITIAL_PURCHASE`, `RENEWAL` and the like, and back to `free` on `EXPIRATION`, as
   `server/app/webhooks.py` does. That is what lifts the session limit, so a changed phone can't.
5. **The Plus screen after a first card**, as decided above.
6. **The privacy notice.** Name the payment provider and what it receives, and bump
   `PRIVACY_NOTICE_VERSION`.

## Analytics

The app has no analytics, on purpose, and none is installed (AGENTS.md: nothing anyone writes goes
to analytics). No onboarding, plan, interest, support mode, exercise or birth information is sent
anywhere for measurement. Adding a provider would need an owner's decision and a privacy notice
change, and must never carry what anyone writes.

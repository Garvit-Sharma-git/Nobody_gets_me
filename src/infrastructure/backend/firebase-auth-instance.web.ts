import type { FirebaseApp } from 'firebase/app';
import { type Auth, browserPopupRedirectResolver, initializeAuth } from 'firebase/auth';

import { sealedSession } from '@/infrastructure/backend/sealed-session';

/**
 * In a browser, the session is kept in the encrypted storage too (sealed-session.ts). The pop-up resolver is
 * what lets Google sign-in open its window; initializeAuth doesn't include it by itself.
 */
export function createAuth(app: FirebaseApp): Auth {
  return initializeAuth(app, {
    persistence: sealedSession,
    popupRedirectResolver: browserPopupRedirectResolver,
  });
}

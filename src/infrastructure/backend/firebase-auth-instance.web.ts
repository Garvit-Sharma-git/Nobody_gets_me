import type { FirebaseApp } from 'firebase/app';
import {
  type Auth,
  browserLocalPersistence,
  browserPopupRedirectResolver,
  initializeAuth,
} from 'firebase/auth';

/**
 * In a browser, Firebase keeps the session in this site's own storage. The pop-up resolver is
 * what lets Google sign-in open its window; initializeAuth doesn't include it by itself.
 */
export function createAuth(app: FirebaseApp): Auth {
  return initializeAuth(app, {
    persistence: browserLocalPersistence,
    popupRedirectResolver: browserPopupRedirectResolver,
  });
}

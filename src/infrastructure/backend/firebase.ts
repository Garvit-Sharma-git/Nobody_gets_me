import { type FirebaseApp, initializeApp } from 'firebase/app';
import type { Auth } from 'firebase/auth';
import { type Firestore, getFirestore } from 'firebase/firestore';

import { env } from '@/infrastructure/backend/env';
import { createAuth } from '@/infrastructure/backend/firebase-auth-instance';

/**
 * The app's Firebase services, or `null` until the EXPO_PUBLIC_FIREBASE_* values are set. See
 * `.env.example`. Made once, on first use.
 */
let services: { app: FirebaseApp; auth: Auth; db: Firestore } | null = null;

export function firebase() {
  if (!env.firebase) {
    return null;
  }
  if (!services) {
    const app = initializeApp(env.firebase);
    services = {
      app,
      auth: createAuth(app),
      db: getFirestore(app),
    };
  }
  return services;
}

/** The Firebase services, or a clear error when the backend isn't configured. */
export function requireFirebase() {
  const ready = firebase();
  if (!ready) {
    throw new Error(
      'Firebase is not configured. Copy .env.example to .env.local and fill in the EXPO_PUBLIC_FIREBASE_* values.',
    );
  }
  return ready;
}

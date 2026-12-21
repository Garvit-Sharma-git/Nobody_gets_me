import type { FirebaseApp } from 'firebase/app';
// The React Native build of Firebase Auth has this; its published types only describe the web.
// @ts-expect-error getReactNativePersistence is exported by the React Native entry point.
import { type Auth, getReactNativePersistence, initializeAuth } from 'firebase/auth';

import { encryptedStorage } from '@/infrastructure/storage/encrypted-storage';

/** On phones the session, with its refresh token, is kept only in the encrypted storage. */
export function createAuth(app: FirebaseApp): Auth {
  return initializeAuth(app, { persistence: getReactNativePersistence(encryptedStorage) });
}

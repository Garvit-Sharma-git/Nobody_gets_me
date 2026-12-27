import { createJSONStorage } from 'zustand/middleware';

import { encryptedStorage } from '@/infrastructure/storage/encrypted-storage';

/**
 * The storage behind `secureJSONStorage`, for removing entries outright. Reads, writes and removals
 * of one entry run in the order they were asked for.
 */
export const secureStorage = encryptedStorage;

/**
 * Persistent storage for sensitive app data, encrypted at rest on phones and in browsers. Metro
 * picks `encrypted-storage.web.ts` for the web app.
 */
export const secureJSONStorage = createJSONStorage(() => secureStorage);

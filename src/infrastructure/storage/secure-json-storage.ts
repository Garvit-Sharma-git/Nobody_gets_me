import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
import { createJSONStorage } from 'zustand/middleware';

import { encryptedStorage } from '@/infrastructure/storage/encrypted-storage';

/**
 * Persistent storage for sensitive app data. On phones every value is encrypted at rest; the
 * web preview, which has no secure keystore, falls back to plain storage.
 */
export const secureStorage = Platform.OS === 'web' ? AsyncStorage : encryptedStorage;

export const secureJSONStorage = createJSONStorage(() => secureStorage);

import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { AppState, Platform } from 'react-native';

import { env } from '@/infrastructure/backend/env';
import { encryptedStorage } from '@/infrastructure/storage/encrypted-storage';

/**
 * The app's Supabase client, or `null` until EXPO_PUBLIC_SUPABASE_URL and
 * EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY are set. See `.env.example`.
 */
export const supabase: SupabaseClient | null =
  env.supabaseUrl && env.supabasePublishableKey
    ? createClient(env.supabaseUrl, env.supabasePublishableKey, {
        auth: {
          // On web, supabase-js falls back to localStorage.
          storage: Platform.OS === 'web' ? undefined : encryptedStorage,
          autoRefreshToken: true,
          persistSession: true,
          detectSessionInUrl: false,
          // Google sign-in comes back with a one-time code, swapped for a session on this phone.
          flowType: 'pkce',
        },
      })
    : null;

/** Returns the Supabase client, or throws a clear error when the backend is not configured. */
export function requireSupabase(): SupabaseClient {
  if (!supabase) {
    throw new Error(
      'Supabase is not configured. Copy .env.example to .env.local and fill in the project URL and publishable key.',
    );
  }
  return supabase;
}

// On native, supabase-js only refreshes tokens while the app is in the foreground.
// Registered once, when this module first loads.
if (supabase && Platform.OS !== 'web') {
  AppState.addEventListener('change', (state) => {
    if (state === 'active') {
      void supabase.auth.startAutoRefresh();
    } else {
      void supabase.auth.stopAutoRefresh();
    }
  });
}

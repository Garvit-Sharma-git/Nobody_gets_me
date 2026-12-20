/**
 * Public runtime configuration.
 *
 * `EXPO_PUBLIC_*` values are inlined into the JavaScript bundle at build time, so anyone
 * with the app can read them. Never put secrets here: AI provider keys and the Supabase
 * service-role key belong in Supabase Edge Function secrets.
 *
 * Expo only inlines variables read with static dot notation, so keep the
 * `process.env.EXPO_PUBLIC_*` reads below exactly as written.
 */

export type PublicEnv = {
  supabaseUrl: string | null;
  supabasePublishableKey: string | null;
};

type RawPublicEnv = {
  supabaseUrl?: string;
  supabasePublishableKey?: string;
};

export function parsePublicEnv(raw: RawPublicEnv): PublicEnv {
  const url = raw.supabaseUrl?.trim() ?? '';
  const key = raw.supabasePublishableKey?.trim() ?? '';

  return {
    supabaseUrl: /^https?:\/\/\S+$/.test(url) ? url.replace(/\/+$/, '') : null,
    supabasePublishableKey: key.length > 0 ? key : null,
  };
}

export const env = parsePublicEnv({
  supabaseUrl: process.env.EXPO_PUBLIC_SUPABASE_URL,
  supabasePublishableKey: process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
});

export const isSupabaseConfigured = env.supabaseUrl !== null && env.supabasePublishableKey !== null;

/** Whether the real AI is switched on. It also needs Supabase to be configured. */
export const isRemoteAiOn = process.env.EXPO_PUBLIC_USE_REMOTE_AI === '1';

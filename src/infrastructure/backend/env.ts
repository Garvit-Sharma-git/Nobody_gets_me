/**
 * Public runtime configuration.
 *
 * `EXPO_PUBLIC_*` values are inlined into the JavaScript bundle at build time, so anyone with
 * the app can read them. Firebase's web config is meant to be public: access is decided by
 * Firebase Auth and the Firestore rules, not by hiding these. Never put secrets here: the AI
 * provider key lives only in the AI Worker's secrets (worker/).
 *
 * Expo only inlines variables read with static dot notation, so keep the
 * `process.env.EXPO_PUBLIC_*` reads below exactly as written.
 */

export type FirebaseConfig = {
  apiKey: string;
  authDomain: string;
  projectId: string;
  appId: string;
  messagingSenderId?: string;
};

export type PublicEnv = {
  firebase: FirebaseConfig | null;
  /** The AI Worker's address, such as https://nobody-gets-me-ai.example.workers.dev. */
  aiUrl: string | null;
  /** The Google OAuth client of type "Web application", needed for Google sign-in on phones. */
  googleWebClientId: string | null;
};

type RawPublicEnv = {
  apiKey?: string;
  authDomain?: string;
  projectId?: string;
  appId?: string;
  messagingSenderId?: string;
  aiUrl?: string;
  googleWebClientId?: string;
};

const clean = (value?: string) => {
  const trimmed = value?.trim() ?? '';
  return trimmed.length > 0 ? trimmed : null;
};

export function parsePublicEnv(raw: RawPublicEnv): PublicEnv {
  const apiKey = clean(raw.apiKey);
  const authDomain = clean(raw.authDomain);
  const projectId = clean(raw.projectId);
  const appId = clean(raw.appId);
  const messagingSenderId = clean(raw.messagingSenderId) ?? undefined;
  return {
    firebase:
      apiKey && authDomain && projectId && appId
        ? { apiKey, authDomain, projectId, appId, messagingSenderId }
        : null,
    aiUrl: /^https?:\/\/\S+$/.test(clean(raw.aiUrl) ?? '')
      ? (clean(raw.aiUrl) ?? '').replace(/\/+$/, '')
      : null,
    googleWebClientId: clean(raw.googleWebClientId),
  };
}

export const env = parsePublicEnv({
  apiKey: process.env.EXPO_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID,
  appId: process.env.EXPO_PUBLIC_FIREBASE_APP_ID,
  messagingSenderId: process.env.EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  aiUrl: process.env.EXPO_PUBLIC_AI_URL,
  googleWebClientId: process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID,
});

export const isFirebaseConfigured = env.firebase !== null;

/** Whether the real AI is switched on. It also needs Firebase and the AI Worker's address. */
export const isRemoteAiOn = process.env.EXPO_PUBLIC_USE_REMOTE_AI === '1' && env.aiUrl !== null;

/**
 * Whether calls and voice typing use Cartesia, through the AI Worker, instead of the phone's own
 * speech, once ENABLE_REMOTE_VOICE lets them (src/composition/device.ts).
 * EXPO_PUBLIC_USE_CLOUD_VOICE=0 can turn it off for one build, but never on.
 */
export const isCloudVoiceOn = isRemoteAiOn && process.env.EXPO_PUBLIC_USE_CLOUD_VOICE !== '0';

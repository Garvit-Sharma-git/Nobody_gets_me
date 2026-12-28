import { requireOptionalNativeModule } from 'expo';
import { Platform } from 'react-native';

import type { Hearing, ListenHandlers, SpeechListener } from '@/application/ports/speech';
import { callLanguage } from '@/infrastructure/device/locale';

type SpeechRecognition = typeof import('expo-speech-recognition').ExpoSpeechRecognitionModule;

let loaded: SpeechRecognition | null | undefined;

/**
 * The phone's own speech recognizer, or null where it isn't built in, as in Expo Go. Its native
 * module is looked for first: loading the package without it reports an error on screen, even
 * when that error is caught. Then the person types instead.
 */
function recognizer(): SpeechRecognition | null {
  if (loaded === undefined) {
    loaded = null;
    const present =
      Platform.OS === 'web' || requireOptionalNativeModule('ExpoSpeechRecognition') !== null;
    if (present) {
      try {
        // A plain require, so the package loads only on phones that have the module.
        // eslint-disable-next-line @typescript-eslint/no-require-imports
        const module: typeof import('expo-speech-recognition') = require('expo-speech-recognition');
        loaded = module.ExpoSpeechRecognitionModule;
      } catch {
        loaded = null;
      }
    }
  }
  return loaded;
}

/**
 * Whether this phone can turn speech into text by itself. A recognizer that would send the sound
 * to Apple, Google or a browser's maker doesn't count, which rules out every browser: the person
 * types instead.
 */
export async function canListen(): Promise<boolean> {
  const module = recognizer();
  try {
    return Boolean(module?.isRecognitionAvailable() && module.supportsOnDeviceRecognition());
  } catch {
    return false;
  }
}

/** Asks once for the microphone and speech recognition. */
export async function allowListening(): Promise<boolean> {
  const module = recognizer();
  if (!module) {
    return false;
  }
  try {
    return (await module.requestPermissionsAsync()).granted;
  } catch {
    return false;
  }
}

/**
 * Sends the call's sound to the loudspeaker or the earpiece. Only iPhone builds with the speech
 * module can switch; elsewhere this returns false and the voice is made quieter instead.
 */
export function routeAudio(loud: boolean): boolean {
  if (Platform.OS !== 'ios') {
    return false;
  }
  const module = recognizer();
  try {
    if (!module) {
      return false;
    }
    module.setCategoryIOS({
      category: 'playAndRecord',
      categoryOptions: loud ? ['defaultToSpeaker', 'allowBluetooth'] : ['allowBluetooth'],
      mode: 'spokenAudio',
    });
    return true;
  } catch {
    return false;
  }
}

/** Gives the phone's audio back once a call is over. */
export function releaseAudio(): void {
  if (Platform.OS !== 'ios') {
    return;
  }
  try {
    recognizer()?.setAudioSessionActiveIOS(false);
  } catch {
    // The phone keeps its own audio settings.
  }
}

/**
 * Listens until stopped. `onText` gets everything heard so far, as the person speaks; `onEnd`
 * gets the final words once, when listening stops, and whether it stopped almost at once.
 * Recognition runs on the phone, or not at all.
 */
export async function listen(handlers: ListenHandlers): Promise<Hearing | null> {
  const module = recognizer();
  if (!module || !(await canListen())) {
    return null;
  }
  let committed = '';
  let interim = '';
  let ended = false;
  const startedAt = Date.now();
  const joined = () => [committed, interim].filter(Boolean).join(' ').trim();
  const finish = () => {
    if (!ended) {
      ended = true;
      subscriptions.forEach((subscription) => subscription.remove());
      handlers.onEnd(joined(), Date.now() - startedAt < 1000);
    }
  };
  const subscriptions = [
    module.addListener('result', (event) => {
      const transcript = event.results[0]?.transcript?.trim() ?? '';
      if (event.isFinal) {
        committed = [committed, transcript].filter(Boolean).join(' ');
        interim = '';
      } else {
        interim = transcript;
      }
      handlers.onText(joined());
    }),
    module.addListener('error', (event) => {
      if (event.error !== 'aborted') {
        handlers.onError(event.error);
      }
    }),
    module.addListener('end', finish),
  ];
  try {
    module.start({
      lang: callLanguage(),
      interimResults: true,
      continuous: true,
      addsPunctuation: true,
      requiresOnDeviceRecognition: true,
    });
  } catch {
    ended = true;
    subscriptions.forEach((subscription) => subscription.remove());
    return null;
  }
  return {
    stop: () => {
      try {
        module.stop();
      } catch {
        finish();
      }
    },
    abort: () => {
      ended = true;
      subscriptions.forEach((subscription) => subscription.remove());
      try {
        module.abort();
      } catch {
        // Already stopped.
      }
    },
  };
}

export const speechListener: SpeechListener = {
  canListen,
  allowListening,
  listen,
  routeAudio,
  releaseAudio,
};

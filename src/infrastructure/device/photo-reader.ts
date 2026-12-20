import { requireOptionalNativeModule } from 'expo';
import { File, Paths } from 'expo-file-system';
import * as ImagePicker from 'expo-image-picker';
import { Platform } from 'react-native';

import type { PhotoReader, PhotoWords } from '@/application/ports/photo-reader';
import { cleanScreenshotText } from '@/domain/photos/screenshot-text';

type TextExtractor = typeof import('expo-text-extractor');

let loaded: TextExtractor | null | undefined;

/**
 * The phone's own text recognition: Apple's Vision on iPhone, Google's ML Kit on Android. It's
 * null where it isn't built in, as in Expo Go and on the web. As with speech, the native module
 * is looked for first, because loading the package without it reports an error on screen.
 */
function extractor(): TextExtractor | null {
  if (loaded === undefined) {
    loaded = null;
    if (Platform.OS !== 'web' && requireOptionalNativeModule('ExpoTextExtractor') !== null) {
      try {
        // A plain require, so the package loads only on phones that have the module.
        // eslint-disable-next-line @typescript-eslint/no-require-imports
        loaded = require('expo-text-extractor') as TextExtractor;
      } catch {
        loaded = null;
      }
    }
  }
  return loaded;
}

/** Whether this phone can read the words in a photo. */
export function canReadPhotos(): boolean {
  try {
    return Boolean(extractor()?.isSupported);
  } catch {
    return false;
  }
}

/** Opens the phone's photo picker for one photo. Null if they change their mind. */
export async function choosePhoto(): Promise<string | null> {
  const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 1 });
  return result.canceled ? null : (result.assets[0]?.uri ?? null);
}

/**
 * Reads the words in a chosen photo, on the phone. The photo never leaves the phone and isn't
 * kept: the picker's temporary copy is deleted as soon as it's been read.
 */
export async function readPhotoWords(uri: string): Promise<PhotoWords> {
  const reader = extractor();
  try {
    if (!reader) {
      return { kind: 'failed' };
    }
    const text = cleanScreenshotText(await reader.extractTextFromImage(uri));
    return text ? { kind: 'words', text } : { kind: 'no-words' };
  } catch {
    // On Android, the reading model can still be downloading the first time.
    return { kind: 'failed' };
  } finally {
    forget(uri);
  }
}

/** Deletes the picker's copy. Only ever a file in the app's own cache, never the original. */
function forget(uri: string): void {
  try {
    if (Platform.OS !== 'web' && uri.startsWith(Paths.cache.uri)) {
      const file = new File(uri);
      if (file.exists) {
        file.delete();
      }
    }
  } catch {
    // The phone clears its own cache in time.
  }
}

export const photoReader: PhotoReader = { canReadPhotos, choosePhoto, readPhotoWords };

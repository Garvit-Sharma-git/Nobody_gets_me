import { requireOptionalNativeModule } from 'expo';
import { File, Paths } from 'expo-file-system';
import * as ImagePicker from 'expo-image-picker';
import { Platform } from 'react-native';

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

const TIME = String.raw`\d{1,2}[:.]\d{2}(?:\s?[ap]\.?m\.?)?`;
const AT_TIME = String.raw`(?:,?\s+(?:at\s+)?${TIME})?`;
const WEEKDAY = String.raw`(?:monday|tuesday|wednesday|thursday|friday|saturday|sunday|mon|tues?|wed|thu(?:rs?)?|fri|sat|sun)\.?`;
const MONTH = String.raw`(?:jan|feb|mar|apr|may|jun|jul|aug|sept?|oct|nov|dec)[a-z]*\.?`;

/**
 * What a messaging app shows around the messages themselves: the status bar, times and dates,
 * read receipts and the empty message box. A whole line has to match, so a message that only
 * mentions a day or a time is kept.
 */
const CHROME: RegExp[] = [
  new RegExp(`^${TIME}$`, 'i'),
  new RegExp(`^(?:today|yesterday|${WEEKDAY})${AT_TIME}$`, 'i'),
  new RegExp(String.raw`^(?:${MONTH}\s+\d{1,2}|\d{1,2}\s+${MONTH})(?:,?\s+\d{4})?${AT_TIME}$`, 'i'),
  new RegExp(String.raw`^\d{1,2}/\d{1,2}/\d{2,4}${AT_TIME}$`, 'i'),
  new RegExp(
    String.raw`^(?:delivered|read|seen|sent|edited)(?:\s+by\s+.+|\s+just now|${AT_TIME})$`,
    'i',
  ),
  /^(?:imessage|text message|sms|rcs message|message|type a message|write a message)$/i,
  /^(?:(?:\d{1,2}[:.]\d{2}|5g\+?|5ge|4g|lte\+?|3g|wi-?fi|\d{1,3}\s?%)\s*)+$/i,
];

/**
 * Turns what the phone read in a screenshot into lines a person would write down: the messages
 * and names, in order, without the app's own labels or stray symbols such as a back arrow.
 */
export function cleanScreenshotText(blocks: string[]): string {
  return blocks
    .flatMap((block) => block.split(/\r?\n/))
    .map((line) =>
      line
        .replace(/\s+/g, ' ')
        .replace(/^[<‹←❮]+\s*/, '')
        .trim(),
    )
    .filter((line) => /[A-Za-z0-9]|[^ -~]/.test(line))
    .filter((line) => !CHROME.some((pattern) => pattern.test(line)))
    .join('\n');
}

/** Opens the phone's photo picker for one photo. Null if they change their mind. */
export async function choosePhoto(): Promise<string | null> {
  const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 1 });
  return result.canceled ? null : (result.assets[0]?.uri ?? null);
}

export type PhotoWords =
  { kind: 'words'; text: string } | { kind: 'no-words' } | { kind: 'failed' };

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

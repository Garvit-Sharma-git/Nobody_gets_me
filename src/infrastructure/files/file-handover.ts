import { Directory, File, Paths } from 'expo-file-system';
import { isAvailableAsync, shareAsync } from 'expo-sharing';
import { Platform } from 'react-native';

import type { FileHandover } from '@/application/ports/personal-data';

/**
 * On phones, a file goes out through the share sheet, which needs a real file. It's written to the
 * app's own cache, in a folder of its own, and is the only unencrypted copy the app ever makes, so
 * it's removed as soon as it can be.
 */
const folder = () => new Directory(Paths.cache, 'your-data');

/**
 * Android says the sheet has closed before the app that was picked has finished reading, so the
 * file stays this long. If the app closes first, `clear` runs the next time it opens.
 */
const ANDROID_KEEP_MS = 10 * 60 * 1000;
let later: ReturnType<typeof setTimeout> | undefined;

function clear(): void {
  clearTimeout(later);
  try {
    if (folder().exists) {
      folder().delete();
    }
  } catch {
    // Tried again before the next file, and the next time the app opens.
  }
}

export const fileHandover: FileHandover = {
  clear,
  async offer(name, contents, mimeType) {
    if (!(await isAvailableAsync())) {
      throw new Error('sharing unavailable');
    }
    clear();
    let shared = false;
    try {
      folder().create({ intermediates: true, idempotent: true });
      const file = new File(folder(), name);
      file.create({ overwrite: true });
      file.write(contents);
      await shareAsync(file.uri, { mimeType });
      shared = true;
    } finally {
      if (shared && Platform.OS === 'android') {
        later = setTimeout(clear, ANDROID_KEEP_MS);
      } else {
        clear();
      }
    }
  },
};

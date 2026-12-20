export type PhotoWords =
  { kind: 'words'; text: string } | { kind: 'no-words' } | { kind: 'failed' };

/** Reads the words in a photo, on the phone. The photo is never uploaded or kept. */
export interface PhotoReader {
  /** Whether this phone can read the words in a photo. */
  canReadPhotos(): boolean;
  /** Opens the photo picker for one photo. Null if the person changes their mind. */
  choosePhoto(): Promise<string | null>;
  /** Reads the photo, then deletes the picker's copy. */
  readPhotoWords(uri: string): Promise<PhotoWords>;
}

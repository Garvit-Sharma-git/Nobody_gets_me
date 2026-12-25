import { Fraunces_600SemiBold } from '@expo-google-fonts/fraunces/600SemiBold';
import { Platform } from 'react-native';

/**
 * Fonts loaded at startup. Only large headings use a custom face: a soft serif that makes
 * the app feel warm and personal. Everything else uses the platform's system font, which
 * is tuned for legibility at every size.
 */
export const fontAssets = { Fraunces_600SemiBold };

export const fontFamily = {
  display: 'Fraunces_600SemiBold',
  /** The system's monospaced face, for a recovery key, so each character is easy to copy down. */
  mono: Platform.select({
    ios: 'Menlo',
    android: 'monospace',
    default: 'ui-monospace, Menlo, monospace',
  }),
} as const;

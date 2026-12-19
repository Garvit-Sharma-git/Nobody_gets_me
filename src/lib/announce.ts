import { AccessibilityInfo, Platform } from 'react-native';

/**
 * Reads something out when a screen reader is on, once it has finished what it's saying. For taps
 * that change a part of the screen the reader isn't on: iPhones ignore live regions, and Android
 * only hears text that was already there. The web preview has no equivalent.
 */
export function announce(text: string): void {
  if (Platform.OS !== 'web') {
    AccessibilityInfo.announceForAccessibilityWithOptions(text, { queue: true });
  }
}

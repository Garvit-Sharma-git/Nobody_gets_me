import * as Haptics from 'expo-haptics';
import { Platform } from 'react-native';

/**
 * Haptics are reserved for meaningful moments: making a choice, confirming a decision,
 * and finishing something. Everyday taps stay silent so feedback keeps its meaning.
 */
export type HapticKind = 'selection' | 'confirm' | 'success';

const ANDROID_HAPTICS: Record<HapticKind, Haptics.AndroidHaptics> = {
  selection: Haptics.AndroidHaptics.Segment_Tick,
  confirm: Haptics.AndroidHaptics.Confirm,
  success: Haptics.AndroidHaptics.Confirm,
};

async function play(kind: HapticKind): Promise<void> {
  if (Platform.OS === 'android') {
    // Native haptic constants feel crisper than the vibrator and need no permission.
    await Haptics.performAndroidHapticsAsync(ANDROID_HAPTICS[kind]);
    return;
  }
  if (Platform.OS !== 'ios') {
    return;
  }
  if (kind === 'selection') {
    await Haptics.selectionAsync();
  } else if (kind === 'confirm') {
    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  } else {
    await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  }
}

export function haptic(kind: HapticKind): void {
  // Haptics are a nicety; a device without them must never break a flow.
  play(kind).catch(() => {});
}

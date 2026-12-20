import * as LocalAuthentication from 'expo-local-authentication';

/** Whether this phone can unlock with a fingerprint or face, so the option can be offered. */
export async function canUseBiometrics(): Promise<boolean> {
  try {
    return (
      (await LocalAuthentication.hasHardwareAsync()) &&
      (await LocalAuthentication.isEnrolledAsync())
    );
  } catch {
    return false;
  }
}

/** Asks for a fingerprint or face. False if it didn't match, or the phone can't. */
export async function unlockWithBiometrics(): Promise<boolean> {
  try {
    const result = await LocalAuthentication.authenticateAsync({
      promptMessage: 'Unlock your reflections',
      cancelLabel: 'Use PIN',
      disableDeviceFallback: true,
    });
    return result.success;
  } catch {
    // Face ID isn't available in Expo Go; the PIN always works.
    return false;
  }
}

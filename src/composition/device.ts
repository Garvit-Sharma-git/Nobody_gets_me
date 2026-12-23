/** What the screens use of the phone itself. */
import type { SpeechListener, SpeechVoice } from '@/application/ports/speech';
import { isCloudVoiceOn } from '@/infrastructure/backend/env';
import { speechListener as phoneListener } from '@/infrastructure/device/speech-listener';
import { speechVoice as phoneVoice } from '@/infrastructure/device/speech-voice';
import { cartesiaOr } from '@/infrastructure/voice/cartesia-listener';
import { cartesiaVoice } from '@/infrastructure/voice/cartesia-voice';

export { canUseBiometrics } from '@/infrastructure/device/biometrics';
export { contactHelpline } from '@/infrastructure/device/contact-helpline';
export { localHelp } from '@/infrastructure/device/locale';
export { photoReader } from '@/infrastructure/device/photo-reader';
export { onReminderOpened, showRemindersWhileOpen } from '@/infrastructure/device/reminders';
export { soundPlayer } from '@/infrastructure/device/sounds';

/**
 * Calls and voice typing use Cartesia through the AI Worker when it's on, on phones and in the
 * web app alike (its `.web.ts` versions), falling back to the phone's or browser's own speech
 * wherever Cartesia can't be reached.
 */
const cloud = isCloudVoiceOn;

export const speechListener: SpeechListener = cloud ? cartesiaOr(phoneListener) : phoneListener;
export const speechVoice: SpeechVoice = cloud ? cartesiaVoice : phoneVoice;

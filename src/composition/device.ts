/** What the screens use of the phone itself. */
import type { SpeechListener, SpeechVoice } from '@/application/ports/speech';
import { ENABLE_REMOTE_VOICE } from '@/config/features';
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
 * Calls and voice typing use Cartesia through the AI Worker when remote voice is on
 * (ENABLE_REMOTE_VOICE), on phones and in the web app alike (its `.web.ts` versions). Otherwise,
 * and wherever Cartesia can't listen, they use only speech handled on the device itself.
 */
const cloud = ENABLE_REMOTE_VOICE && isCloudVoiceOn;

export const speechListener: SpeechListener = cloud ? cartesiaOr(phoneListener) : phoneListener;
export const speechVoice: SpeechVoice = cloud ? cartesiaVoice : phoneVoice;

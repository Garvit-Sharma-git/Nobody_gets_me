import { useRouter } from 'expo-router';

import { VoiceSheet } from '@/presentation/features/calls/components/voice-sheet';

/** Settings: change the voice calls are spoken in. */
export default function CallVoiceScreen() {
  const router = useRouter();
  return (
    <VoiceSheet actionLabel="Save voice" actionTestID="voice-save" onChoose={() => router.back()} />
  );
}

import { useRouter } from 'expo-router';

import { VoiceSheet } from '@/presentation/features/calls/components/voice-sheet';

/**
 * Before the first call: which voice would you like to hear? Once picked, later calls start
 * straight away in it, and Settings can change it.
 */
export default function ChooseVoiceScreen() {
  const router = useRouter();
  return (
    <VoiceSheet
      actionLabel="Start call"
      actionIcon="call"
      actionTestID="call-start"
      beforeCall
      onChoose={(voice) => router.replace({ pathname: '/call/live', params: voice })}
    />
  );
}

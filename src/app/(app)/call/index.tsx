import { useLocalSearchParams, useRouter } from 'expo-router';

import { parseOpening } from '@/domain/calls/types';

import { VoiceSheet } from '@/presentation/features/calls/components/voice-sheet';

/**
 * Before the first call: which voice would you like to hear? Once picked, later calls start
 * straight away in it, and Settings can change it.
 */
export default function ChooseVoiceScreen() {
  const router = useRouter();
  const opening = parseOpening(useLocalSearchParams<{ opening?: string }>().opening);
  return (
    <VoiceSheet
      actionLabel="Start call"
      actionIcon="call"
      actionTestID="call-start"
      beforeCall
      onChoose={(voice) =>
        router.replace({ pathname: '/call/live', params: { ...voice, opening } })
      }
    />
  );
}

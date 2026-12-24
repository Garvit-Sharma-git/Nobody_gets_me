import { useEffect, useState, useSyncExternalStore } from 'react';

import { newCall } from '@/composition/use-cases';
import type { CallOpening, CallVoice } from '@/domain/calls/types';

/** Runs one call while its screen is open. */
export function useCall(voice: CallVoice, opening: CallOpening = 'usual') {
  // The call starts once, with the voice picked before it.
  const [call] = useState(() => newCall(voice, opening));
  const view = useSyncExternalStore(call.watch, call.view, call.view);

  useEffect(() => {
    call.start();
    // A call that's left in any way, even by the back gesture, still ends and is saved, and its
    // conversation is cleared from memory once the call screen is gone.
    return call.leave;
  }, [call]);

  const { callId, submit, toggleMute, toggleSpeaker, end, retry } = call;
  return { ...view, callId, submit, toggleMute, toggleSpeaker, end, retry };
}

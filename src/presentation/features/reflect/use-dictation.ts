import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';

import type { DictationProblem } from '@/application/dictation/dictation';
import { newDictation } from '@/composition/use-cases';
import { haptic } from '@/presentation/lib/haptics';

const PROBLEM_NOTES: Record<DictationProblem, string> = {
  'not-available':
    'Voice typing isn’t available in this version of the app. Try the mic on your keyboard, or type.',
  'no-permission':
    'To talk instead of type, turn on the microphone for Nobody Gets Me in your phone’s settings.',
  'not-heard': 'I didn’t catch that. Tap the mic and try again.',
  stopped: 'Voice typing stopped. You can try again, or type.',
};

/**
 * Voice typing for the chat. It stops when the person taps the mic again, after a long pause, or
 * when they leave the chat.
 */
export function useDictation({
  value,
  onChange,
  onNote,
}: {
  value: string;
  onChange: (text: string) => void;
  onNote: (note: string | null) => void;
}) {
  const [listening, setListening] = useState(false);
  const [dictation] = useState(() =>
    newDictation((now) => {
      setListening(now);
      if (now) {
        haptic('selection');
      }
    }),
  );
  const { cancel } = dictation;

  // Leaving the chat, for another tab or a call, turns the mic off.
  useFocusEffect(useCallback(() => cancel, [cancel]));

  const start = () => {
    onNote(null);
    void dictation.start({
      written: value,
      onChange,
      onProblem: (problem) => onNote(PROBLEM_NOTES[problem]),
    });
  };

  return {
    listening,
    /** Starts voice typing, or stops it and keeps the words. */
    toggle: () => (listening ? dictation.stop() : start()),
    cancel,
  };
}

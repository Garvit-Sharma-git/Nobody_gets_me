import { useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';

import {
  allowListening,
  canListen,
  type Hearing,
  listen,
  releaseAudio,
} from '@/features/calls/listen';
import { haptic } from '@/lib/haptics';

/** A long pause ends voice typing by itself, so the mic is never left on by mistake. */
export const DICTATION_TIMING = { quietMs: 8000 };

const NOT_AVAILABLE =
  'Voice typing isn’t available in this version of the app. Try the mic on your keyboard, or type.';
const NO_PERMISSION =
  'To talk instead of type, turn on the microphone for Nobody Gets Me in your phone’s settings.';
const NOT_HEARD = 'I didn’t catch that. Tap the mic and try again.';
const STOPPED = 'Voice typing stopped. You can try again, or type.';

/**
 * Voice typing for the chat. What the person says appears in the box as they speak, after
 * anything already written, for them to check before sending. Nothing is recorded: the phone
 * turns speech into text, on the phone where it can. It stops when they tap the mic again, after
 * a long pause, or when they leave the chat.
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
  const hearing = useRef<Hearing | null>(null);
  const quiet = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearQuiet = useCallback(() => {
    if (quiet.current) {
      clearTimeout(quiet.current);
      quiet.current = null;
    }
  }, []);

  /** Stops listening and keeps what was said. */
  const stop = useCallback(() => {
    clearQuiet();
    hearing.current?.stop();
  }, [clearQuiet]);

  /** Stops listening and lets late words go, such as when the message is sent. */
  const cancel = useCallback(() => {
    clearQuiet();
    const current = hearing.current;
    hearing.current = null;
    if (current) {
      current.abort();
      releaseAudio();
    }
    setListening(false);
  }, [clearQuiet]);

  // Leaving the chat, for another tab or a call, turns the mic off.
  useFocusEffect(useCallback(() => cancel, [cancel]));

  const start = async () => {
    onNote(null);
    if (!(await canListen())) {
      onNote(NOT_AVAILABLE);
      return;
    }
    if (!(await allowListening())) {
      onNote(NO_PERMISSION);
      return;
    }
    const before = value.trim();
    const after = (words: string) => [before, words].filter(Boolean).join(' ');
    const waitForQuiet = () => {
      clearQuiet();
      quiet.current = setTimeout(stop, DICTATION_TIMING.quietMs);
    };
    const current = await listen({
      onText: (words) => {
        onChange(after(words));
        waitForQuiet();
      },
      onEnd: (words) => {
        clearQuiet();
        hearing.current = null;
        setListening(false);
        releaseAudio();
        if (words) {
          onChange(after(words));
        }
      },
      onError: (code) => {
        if (code === 'no-speech' || code === 'speech-timeout') {
          onNote(NOT_HEARD);
        } else if (code === 'not-allowed' || code === 'service-not-allowed') {
          onNote(NO_PERMISSION);
        } else {
          onNote(STOPPED);
        }
      },
    });
    if (!current) {
      onNote(NOT_AVAILABLE);
      return;
    }
    hearing.current = current;
    setListening(true);
    haptic('selection');
    waitForQuiet();
  };

  return {
    listening,
    /** Starts voice typing, or stops it and keeps the words. */
    toggle: () => (listening ? stop() : void start()),
    cancel,
  };
}

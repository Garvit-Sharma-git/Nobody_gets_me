import type { Hearing, SpeechListener } from '@/application/ports/speech';

/** A long pause ends voice typing by itself, so the mic is never left on by mistake. */
export const DICTATION_TIMING = { quietMs: 8000 };

/** Why voice typing didn't start, or stopped. The screen puts it into words. */
export type DictationProblem = 'not-available' | 'no-permission' | 'not-heard' | 'stopped';

export type DictationTurn = {
  /** What's already in the box. Spoken words go after it. */
  written: string;
  onChange: (text: string) => void;
  onProblem: (problem: DictationProblem) => void;
};

const problemFrom = (code: string): DictationProblem => {
  if (code === 'no-speech' || code === 'speech-timeout') {
    return 'not-heard';
  }
  return code === 'not-allowed' || code === 'service-not-allowed' ? 'no-permission' : 'stopped';
};

/**
 * Voice typing. What the person says appears as they speak, for them to check before sending.
 * Nothing is recorded: the phone turns speech into text, on the phone where it can.
 */
export function createDictation(
  listener: SpeechListener,
  onListening: (listening: boolean) => void,
) {
  let hearing: Hearing | null = null;
  let quiet: ReturnType<typeof setTimeout> | null = null;

  const clearQuiet = () => {
    if (quiet) {
      clearTimeout(quiet);
      quiet = null;
    }
  };

  /** Stops listening and keeps what was said. */
  const stop = () => {
    clearQuiet();
    hearing?.stop();
  };

  /** Stops listening and lets late words go, such as when the message is sent. */
  const cancel = () => {
    clearQuiet();
    const current = hearing;
    hearing = null;
    if (current) {
      current.abort();
      listener.releaseAudio();
    }
    onListening(false);
  };

  const start = async ({ written, onChange, onProblem }: DictationTurn): Promise<void> => {
    if (!(await listener.canListen())) {
      onProblem('not-available');
      return;
    }
    if (!(await listener.allowListening())) {
      onProblem('no-permission');
      return;
    }
    const before = written.trim();
    const after = (words: string) => [before, words].filter(Boolean).join(' ');
    const waitForQuiet = () => {
      clearQuiet();
      quiet = setTimeout(stop, DICTATION_TIMING.quietMs);
    };
    const current = await listener.listen({
      onText: (words) => {
        onChange(after(words));
        waitForQuiet();
      },
      onEnd: (words) => {
        clearQuiet();
        hearing = null;
        onListening(false);
        listener.releaseAudio();
        if (words) {
          onChange(after(words));
        }
      },
      onError: (code) => onProblem(problemFrom(code)),
    });
    if (!current) {
      onProblem('not-available');
      return;
    }
    hearing = current;
    onListening(true);
    waitForQuiet();
  };

  return { start, stop, cancel };
}

export type Dictation = ReturnType<typeof createDictation>;

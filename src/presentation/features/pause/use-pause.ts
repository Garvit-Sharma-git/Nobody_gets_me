import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import { useEffect, useRef, useState } from 'react';
import { Easing, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';

import {
  BREATH_PULSES,
  type BreathPhase,
  pauseAt,
  PAUSE_TIMING,
  pauseLength,
} from '@/domain/wellbeing/pause';
import { announce } from '@/presentation/lib/announce';
import { haptic } from '@/presentation/lib/haptics';

const PHASE_WORDS: Record<Exclude<BreathPhase, 'done'>, string> = {
  in: 'Breathe in',
  out: 'Breathe out',
};

const KEEP_AWAKE_TAG = 'one-minute-pause';

export type PauseState = 'ready' | Exclude<BreathPhase, 'done'> | 'done';

/**
 * Runs the one-minute pause while its screen is open: which half of the breath it's in, how long
 * is left, and a 0-to-1 `breath` for the animal to follow, with taps to feel along the way. With
 * reduced motion the animal stays still; the words and taps carry on. The screen stays on while
 * it runs, and everything stops when the pause's screen closes.
 */
export function usePause() {
  const reduceMotion = useReducedMotion();
  const breath = useSharedValue(0);
  const [state, setState] = useState<PauseState>('ready');
  const [secondsLeft, setSecondsLeft] = useState(Math.round(pauseLength() / 1000));
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const phase = useRef<PauseState>('ready');

  useEffect(() => {
    if (startedAt === null) {
      return;
    }
    const tick = () => {
      const now = pauseAt(Date.now() - startedAt);
      setSecondsLeft(now.secondsLeft);
      if (now.phase === phase.current) {
        return;
      }
      phase.current = now.phase;
      setState(now.phase);
      if (now.phase === 'done') {
        breath.set(reduceMotion ? 0 : withTiming(0, { duration: 600 }));
        haptic('success');
        announce('That’s a minute.');
        return;
      }
      announce(PHASE_WORDS[now.phase]);
      if (!reduceMotion) {
        breath.set(
          withTiming(now.phase === 'in' ? 1 : 0, {
            duration: PAUSE_TIMING.halfMs,
            easing: Easing.inOut(Easing.sin),
          }),
        );
      }
    };
    tick();
    const timer = setInterval(tick, 200);
    return () => clearInterval(timer);
  }, [breath, reduceMotion, startedAt]);

  // The taps belong to one half of a breath, and stop with it.
  useEffect(() => {
    if (state !== 'in' && state !== 'out') {
      return;
    }
    const taps = BREATH_PULSES[state].map(({ at, strength }) =>
      setTimeout(
        () => haptic(strength === 'soft' ? 'breathSoft' : 'breathFull'),
        at * PAUSE_TIMING.halfMs,
      ),
    );
    return () => taps.forEach(clearTimeout);
  }, [state]);

  // Nobody touches the phone for a minute, which is long enough for it to lock itself.
  const breathing = state === 'in' || state === 'out';
  useEffect(() => {
    if (!breathing) {
      return;
    }
    activateKeepAwakeAsync(KEEP_AWAKE_TAG).catch(() => {});
    return () => {
      deactivateKeepAwake(KEEP_AWAKE_TAG).catch(() => {});
    };
  }, [breathing]);

  const start = () => {
    phase.current = 'ready';
    setStartedAt(Date.now());
  };

  const stop = () => {
    setStartedAt(null);
    phase.current = 'ready';
    breath.set(reduceMotion ? 0 : withTiming(0, { duration: 600 }));
    setState('ready');
    setSecondsLeft(Math.round(pauseLength() / 1000));
  };

  return { state, breathing, secondsLeft, breath, start, stop, words: PHASE_WORDS };
}

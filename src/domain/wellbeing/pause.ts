/**
 * The one-minute pause: slow, even breaths, in for five seconds and out for five, six times.
 * Even breathing at about six breaths a minute is a common, gentle way to settle.
 */
export const PAUSE_TIMING = {
  /** One breath in, or one breath out. */
  halfMs: 5000,
  breaths: 6,
};

export type BreathPhase = 'in' | 'out' | 'done';

export const pauseLength = () => PAUSE_TIMING.halfMs * 2 * PAUSE_TIMING.breaths;

/** Where the pause is after `elapsedMs`: breathing in or out, or finished, and what's left. */
export function pauseAt(elapsedMs: number): { phase: BreathPhase; secondsLeft: number } {
  const total = pauseLength();
  if (elapsedMs >= total) {
    return { phase: 'done', secondsLeft: 0 };
  }
  const half = Math.floor(Math.max(0, elapsedMs) / PAUSE_TIMING.halfMs);
  return {
    phase: half % 2 === 0 ? 'in' : 'out',
    secondsLeft: Math.ceil((total - Math.max(0, elapsedMs)) / 1000),
  };
}

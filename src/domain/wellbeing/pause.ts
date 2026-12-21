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

/**
 * A pattern to feel with each breath, so it can be followed with eyes closed: gentle taps that
 * gather as the lungs fill, then spread out as they empty. `at` is how far through that half of
 * the breath each one lands, from 0 to 1.
 */
export const BREATH_PULSES: Record<
  Exclude<BreathPhase, 'done'>,
  readonly { at: number; strength: 'soft' | 'full' }[]
> = {
  in: [
    { at: 0, strength: 'soft' },
    { at: 0.2, strength: 'soft' },
    { at: 0.38, strength: 'soft' },
    { at: 0.54, strength: 'soft' },
    { at: 0.68, strength: 'full' },
    { at: 0.8, strength: 'full' },
    { at: 0.9, strength: 'full' },
  ],
  out: [
    { at: 0, strength: 'full' },
    { at: 0.14, strength: 'soft' },
    { at: 0.32, strength: 'soft' },
    { at: 0.56, strength: 'soft' },
  ],
};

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

import { useEffect, useRef } from 'react';

export type Schedule = (callback: () => void, delayMs: number) => void;

/**
 * Plays a timed sequence once each time `active` turns on, such as a demo revealing its
 * pieces. The sequence doesn't restart on unrelated re-renders, and its timers are cancelled
 * when it stops or the component unmounts.
 */
export function useSequence(active: boolean, play: (schedule: Schedule) => void): void {
  const playRef = useRef(play);

  useEffect(() => {
    playRef.current = play;
  });

  useEffect(() => {
    if (!active) {
      return;
    }
    const timers: ReturnType<typeof setTimeout>[] = [];
    playRef.current((callback, delayMs) => {
      timers.push(setTimeout(callback, delayMs));
    });
    return () => timers.forEach(clearTimeout);
  }, [active]);
}

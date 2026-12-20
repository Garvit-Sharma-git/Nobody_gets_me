import { useEffect, useState } from 'react';

import { useLockStore } from '@/composition/stores';

/** Why a PIN can't be tried right now, counted down, or null when it can. */
export function usePinWait(): string | null {
  const waitUntil = useLockStore((state) => state.waitUntil);
  const [now, setNow] = useState(() => Date.now());
  // The clock may be a moment behind when a new wait begins.
  const seconds = Math.ceil((waitUntil - now) / 1000);
  const waiting = seconds > 0;

  useEffect(() => {
    if (waitUntil <= Date.now()) {
      return;
    }
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [waitUntil, waiting]);

  if (!waiting) {
    return null;
  }
  const left =
    seconds <= 60
      ? `${seconds} ${seconds === 1 ? 'second' : 'seconds'}`
      : `${Math.ceil(seconds / 60)} minutes`;
  return `Too many tries. Try again in ${left}.`;
}

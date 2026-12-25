import { useCallback, useRef, useState } from 'react';

type Attempt = { save: () => Promise<boolean>; then?: () => void };

/**
 * A save that the account has to confirm: one at a time, however often it's tapped. `then` runs
 * only once it's confirmed; otherwise `failed` turns on, and `retry` tries the same save again.
 */
export function useSave() {
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);
  const last = useRef<Attempt | null>(null);
  const busy = useRef(false);

  const run = useCallback(async (save: () => Promise<boolean>, then?: () => void) => {
    if (busy.current) {
      return false;
    }
    busy.current = true;
    last.current = { save, then };
    setSaving(true);
    setFailed(false);
    let ok = false;
    try {
      ok = await save();
    } catch {
      ok = false;
    }
    busy.current = false;
    setSaving(false);
    setFailed(!ok);
    if (ok) {
      then?.();
    }
    return ok;
  }, []);

  const retry = useCallback(() => {
    if (last.current) {
      void run(last.current.save, last.current.then);
    }
  }, [run]);

  return { saving, failed, run, retry };
}

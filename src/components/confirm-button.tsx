import { useState } from 'react';

import { Button } from '@/components/button';
import { useSequence } from '@/hooks/use-sequence';
import { haptic } from '@/lib/haptics';

/**
 * A destructive action that needs two taps: the first arms it, the second does it. It disarms
 * itself after a few seconds, so a stray tap can never delete anything.
 */
export function ConfirmButton({
  label,
  confirmLabel,
  onConfirm,
  testID,
}: {
  label: string;
  confirmLabel: string;
  onConfirm: () => void;
  testID?: string;
}) {
  const [armed, setArmed] = useState(false);

  useSequence(armed, (schedule) => schedule(() => setArmed(false), 4000));

  return (
    <Button
      testID={testID}
      variant="danger"
      label={armed ? confirmLabel : label}
      accessibilityHint={armed ? 'Tap again to confirm' : undefined}
      onPress={() => {
        if (armed) {
          setArmed(false);
          haptic('confirm');
          onConfirm();
        } else {
          setArmed(true);
        }
      }}
    />
  );
}

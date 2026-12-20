import { useState } from 'react';

import { Button } from '@/presentation/components/button';
import { useSequence } from '@/presentation/hooks/use-sequence';
import { DOUBLE_TAP_MS } from '@/presentation/lib/double-tap';
import { haptic } from '@/presentation/lib/haptics';

/**
 * An action that's hard to take back and needs two taps: the first arms it, the second does it.
 * It disarms itself after a few seconds and ignores a double tap, so a slip can never do it.
 */
export function ConfirmButton({
  label,
  confirmLabel,
  onConfirm,
  variant = 'danger',
  testID,
}: {
  label: string;
  confirmLabel: string;
  onConfirm: () => void;
  /** Quiet suits a choice that isn't destructive, only final. */
  variant?: 'danger' | 'quiet';
  testID?: string;
}) {
  const [armedAt, setArmedAt] = useState<number | null>(null);
  const armed = armedAt !== null;

  useSequence(armed, (schedule) => schedule(() => setArmedAt(null), 4000));

  return (
    <Button
      testID={testID}
      variant={variant}
      label={armed ? confirmLabel : label}
      accessibilityHint={armed ? 'Tap again to confirm' : undefined}
      onPress={() => {
        if (armedAt === null) {
          setArmedAt(Date.now());
        } else if (Date.now() - armedAt >= DOUBLE_TAP_MS) {
          setArmedAt(null);
          haptic('confirm');
          onConfirm();
        }
      }}
    />
  );
}

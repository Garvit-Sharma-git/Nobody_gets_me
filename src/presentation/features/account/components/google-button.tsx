import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { auth } from '@/composition/auth';
import type { AuthError } from '@/domain/account/account';
import { Button } from '@/presentation/components/button';
import { ThemedText } from '@/presentation/components/themed-text';
import { useTheme } from '@/presentation/hooks/use-theme';
import { spacing } from '@/presentation/theme/tokens';

/**
 * "Continue with Google", then a quiet "or" before the email form. A closed Google window says
 * nothing; anything else that goes wrong is passed up to show with the form.
 */
export function GoogleButton({
  adultConfirmedAt,
  onError,
  divider = true,
}: {
  adultConfirmedAt: string | null;
  onError: (error: AuthError | null) => void;
  /** The "or with email" line, for when the email form is right below. */
  divider?: boolean;
}) {
  const { colors } = useTheme();
  const [busy, setBusy] = useState(false);

  const go = async () => {
    if (busy) {
      return;
    }
    setBusy(true);
    onError(null);
    const result = await auth.continueWithGoogle(adultConfirmedAt);
    setBusy(false);
    // Signed in: the guards move on to onboarding.
    if (!result.ok && result.error !== 'cancelled') {
      onError(result.error);
    }
  };

  return (
    <View style={styles.wrap}>
      <Button
        testID="continue-google"
        variant="secondary"
        icon="logo-google"
        label={busy ? 'Opening Google…' : 'Continue with Google'}
        disabled={busy}
        onPress={() => void go()}
      />
      {divider ? (
        <View
          style={styles.or}
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants">
          <View style={[styles.rule, { backgroundColor: colors.border }]} />
          <ThemedText variant="caption" color="textMuted">
            or with email
          </ThemedText>
          <View style={[styles.rule, { backgroundColor: colors.border }]} />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    gap: spacing.md,
  },
  or: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: spacing.sm,
  },
  rule: {
    flex: 1,
    height: StyleSheet.hairlineWidth,
  },
});

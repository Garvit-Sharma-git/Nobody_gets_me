import { useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { FREE_TRIAL_SESSIONS } from '@/domain/plans/plans';
import { Button } from '@/presentation/components/button';
import { ThemedText } from '@/presentation/components/themed-text';
import { useTheme } from '@/presentation/hooks/use-theme';
import { radius, spacing } from '@/presentation/theme/tokens';

/** "2027-01-01" as "January 1, 2027". The date is the server's; the app never works one out. */
function formatServerDate(day: string): string {
  return new Date(`${day}T00:00:00Z`).toLocaleDateString('en-US', {
    month: 'long',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

/**
 * The free trial's Clarity Sessions are used up. Said plainly, with no way to pay: saved cards
 * are one tap away, and Home is the other. The limit is the AI Worker's, so nothing on the phone
 * can start another session; help lines stay in Settings, and the tab bar stays.
 */
export function SessionLimit({ resetsOn }: { resetsOn: string | null }) {
  const router = useRouter();
  const { colors } = useTheme();
  return (
    <View
      testID="session-limit"
      accessibilityRole="summary"
      style={[styles.panel, { backgroundColor: colors.surface, borderColor: colors.border }]}>
      <ThemedText variant="label" accessibilityRole="header">
        You’ve used your free Clarity Sessions.
      </ThemedText>
      <ThemedText testID="session-limit-body" variant="caption" color="textMuted">
        Your {FREE_TRIAL_SESSIONS} free sessions have been used.
        {resetsOn
          ? ` Your free Clarity Sessions will be available again on ${formatServerDate(resetsOn)}.`
          : ''}
      </ThemedText>
      <Button
        testID="limit-saved-cards"
        variant="secondary"
        label="View saved Clarity Cards"
        onPress={() => router.navigate('/history')}
      />
      <Button
        testID="limit-home"
        variant="quiet"
        label="Return to Home"
        onPress={() => router.navigate('/')}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  panel: {
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    gap: spacing.sm,
    padding: spacing.md,
  },
});

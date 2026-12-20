import { StyleSheet, View } from 'react-native';

import { localHelp } from '@/composition/device';
import type { SafetyConcern } from '@/domain/clarity/types';
import { needsEmergencyNote } from '@/domain/safety/helplines';
import { FadeIn } from '@/presentation/components/fade-in';
import { ThemedText } from '@/presentation/components/themed-text';
import { HelplinePills } from '@/presentation/features/safety/helpline-pills';
import { useTheme } from '@/presentation/hooks/use-theme';
import { radius, spacing } from '@/presentation/theme/tokens';

const COPY: Record<SafetyConcern, { title: string; line: string }> = {
  crisis: {
    title: 'You deserve support right now.',
    line: 'This app can’t help in an emergency, but these people can, for free:',
  },
  abuse: {
    title: 'What you’re describing isn’t okay.',
    line: 'Being hurt, threatened or controlled is never your fault, and you deserve to feel safe. These people can help, for free and in confidence:',
  },
};

/** Shown the moment someone may be unsafe. Always free, never behind a paywall. */
export function CrisisCard({ concern = 'crisis' }: { concern?: SafetyConcern }) {
  const { colors } = useTheme();
  const copy = COPY[concern];
  const help = localHelp();
  const lines = concern === 'abuse' ? help.abuse : help.crisis;
  return (
    <FadeIn>
      <View accessibilityRole="alert" style={[styles.card, { backgroundColor: colors.roseSoft }]}>
        <ThemedText variant="bodyStrong">{copy.title}</ThemedText>
        <ThemedText variant="caption">{copy.line}</ThemedText>
        <HelplinePills helplines={lines} />
        {needsEmergencyNote(help, lines) ? (
          <ThemedText variant="caption" color="textMuted">
            {help.emergency}
          </ThemedText>
        ) : null}
      </View>
    </FadeIn>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: radius.lg,
    gap: spacing.sm,
    padding: spacing.md,
  },
});

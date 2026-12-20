import { useCanGoBack } from 'expo-router';
import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppScreen } from '@/presentation/components/app-screen';
import { BackButton } from '@/presentation/components/back-button';
import { FadeIn } from '@/presentation/components/fade-in';
import { ThemedText } from '@/presentation/components/themed-text';
import { spacing } from '@/presentation/theme/tokens';

/** The frame for signing up and logging in: back top left, a headline, the form, the action. */
export function AuthScreen({
  title,
  line,
  children,
  footer,
}: {
  title: string;
  line?: string;
  children?: ReactNode;
  footer: ReactNode;
}) {
  const canGoBack = useCanGoBack();
  return (
    <AppScreen
      keyboard
      left={canGoBack ? <BackButton /> : null}
      footer={<View style={styles.footer}>{footer}</View>}>
      <FadeIn order={0} style={styles.header}>
        <ThemedText variant="title" accessibilityRole="header">
          {title}
        </ThemedText>
        {line ? <ThemedText color="textMuted">{line}</ThemedText> : null}
      </FadeIn>
      {children ? (
        <FadeIn order={1} style={styles.body}>
          {children}
        </FadeIn>
      ) : null}
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  header: {
    gap: spacing.xs,
  },
  body: {
    gap: spacing.md,
  },
  footer: {
    gap: spacing.sm,
  },
});

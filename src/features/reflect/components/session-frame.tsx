import { useRouter } from 'expo-router';
import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppScreen } from '@/components/app-screen';
import { Button } from '@/components/button';
import { ThemedText } from '@/components/themed-text';
import { CloseFlowButton } from '@/features/reflect/components/close-flow-button';
import { SessionProgress } from '@/features/reflect/components/session-progress';
import { sessionSteps, type SessionStep } from '@/features/reflect/flow';
import { useSessionStore } from '@/features/reflect/session-store';
import { spacing } from '@/theme/tokens';

/**
 * The frame for every step of a Clarity Session: the X home on the left (it asks first once
 * something is written), progress in the middle, and help on the right.
 */
export function SessionFrame({
  step,
  children,
  footer,
  keyboard = false,
}: {
  step: SessionStep;
  children: ReactNode;
  footer?: ReactNode;
  keyboard?: boolean;
}) {
  const hasWords = useSessionStore((state) => state.text.trim().length > 0);
  const hasPerspectives = useSessionStore((state) =>
    state.clarity ? state.clarity.perspectives.length > 0 : true,
  );
  const steps = sessionSteps(hasPerspectives);
  return (
    <AppScreen
      keyboard={keyboard}
      ambient={false}
      left={<CloseFlowButton confirm={hasWords} />}
      center={<SessionProgress step={steps.indexOf(step) + 1} total={steps.length} />}
      footer={footer}>
      {children}
    </AppScreen>
  );
}

/** Shown if a step opens without its session, for example after the web preview reloads. */
export function SessionGone() {
  const router = useRouter();
  return (
    <AppScreen
      centered
      ambient={false}
      left={<CloseFlowButton confirm={false} />}
      footer={<Button label="Back to Home" onPress={() => router.dismissTo('/')} />}>
      <View style={styles.center}>
        <ThemedText variant="title" accessibilityRole="header" style={styles.centered}>
          This session has closed
        </ThemedText>
        <ThemedText color="textMuted" style={styles.centered}>
          Nothing from it was kept. You can start a new one from Home.
        </ThemedText>
      </View>
    </AppScreen>
  );
}

/** A step's headline, with at most one short line under it. */
export function StepHeader({ title, line }: { title: string; line?: string }) {
  return (
    <View style={styles.header}>
      <ThemedText variant="title" accessibilityRole="header">
        {title}
      </ThemedText>
      {line ? <ThemedText color="textMuted">{line}</ThemedText> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  center: {
    alignItems: 'center',
    gap: spacing.sm,
  },
  centered: {
    textAlign: 'center',
  },
  header: {
    gap: spacing.xs,
  },
});

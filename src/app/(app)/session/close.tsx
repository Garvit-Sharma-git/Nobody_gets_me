import { useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { AppScreen } from '@/components/app-screen';
import { Button } from '@/components/button';
import { FadeIn } from '@/components/fade-in';
import { Icon } from '@/components/icon';
import { PopIn } from '@/components/pop-in';
import { ThemedText } from '@/components/themed-text';
import { usePreferencesStore } from '@/features/preferences/store';
import { useSessionStore } from '@/features/reflect/session-store';
import { SAYS_SOMETHING } from '@/features/reflect/taxonomy';
import { ReminderPicker } from '@/features/revisit/components/reminder-picker';
import { useTheme } from '@/hooks/use-theme';
import { radius, spacing } from '@/theme/tokens';

/**
 * The end of the session: a grounded line, and a few optional things. It never pushes another
 * conversation, and Done always goes home.
 */
export default function CloseScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const savedId = useSessionStore((state) => state.savedId);
  const nextStep = useSessionStore((state) => state.nextStep);
  const offerReminder = usePreferencesStore((state) => state.revisitReminders);
  const saysSomething = nextStep !== null && SAYS_SOMETHING.includes(nextStep.kind);

  return (
    <AppScreen
      ambient={false}
      left={null}
      footer={
        <Button
          testID="close-done"
          label="Done"
          haptic="success"
          onPress={() => router.dismissTo('/')}
        />
      }>
      <View style={styles.top}>
        <PopIn>
          <View style={[styles.badge, { backgroundColor: colors.mint }]}>
            <Icon name="leaf-outline" size={30} color="primary" />
          </View>
        </PopIn>
        <FadeIn order={1} style={styles.copy}>
          <ThemedText variant="title" accessibilityRole="header" style={styles.centered}>
            You don’t need to solve the whole situation right now.
          </ThemedText>
          <ThemedText color="textMuted" style={styles.centered}>
            You’ve taken a step toward understanding it.
          </ThemedText>
        </FadeIn>
        {savedId ? (
          <FadeIn order={2} style={styles.saved}>
            <Icon name="checkmark-circle" size={18} color="primary" />
            <ThemedText testID="saved-note" variant="label" color="primary">
              Saved to History
            </ThemedText>
          </FadeIn>
        ) : null}
      </View>

      {savedId && offerReminder ? (
        <FadeIn order={3}>
          <ReminderPicker reflectionId={savedId} />
        </FadeIn>
      ) : null}

      {saysSomething ? (
        <FadeIn
          order={4}
          style={[styles.say, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <ThemedText variant="label">Not sure how to say it?</ThemedText>
          <Button
            testID="say-it"
            variant="secondary"
            icon="chatbubble-ellipses-outline"
            label="Help me say it"
            onPress={() =>
              router.push(savedId ? { pathname: '/say-it', params: { id: savedId } } : '/say-it')
            }
          />
        </FadeIn>
      ) : null}
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  top: {
    alignItems: 'center',
    gap: spacing.md,
    paddingTop: spacing.lg,
  },
  badge: {
    alignItems: 'center',
    borderRadius: radius.pill,
    height: 72,
    justifyContent: 'center',
    width: 72,
  },
  copy: {
    gap: spacing.sm,
  },
  centered: {
    textAlign: 'center',
  },
  saved: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: spacing.xs + 2,
  },
  say: {
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    gap: spacing.sm,
    padding: spacing.md,
  },
});

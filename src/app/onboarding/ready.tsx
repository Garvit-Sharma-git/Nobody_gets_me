import { StyleSheet, View } from 'react-native';

import { openerFor } from '@/application/guide/guide-lines';
import { useOnboardingStore } from '@/composition/stores';
import { onboarding } from '@/composition/use-cases';
import { FREE_SESSIONS_PER_MONTH } from '@/domain/plans/plans';
import { Button } from '@/presentation/components/button';
import { FadeIn } from '@/presentation/components/fade-in';
import { Icon } from '@/presentation/components/icon';
import { ThemedText } from '@/presentation/components/themed-text';
import { OnboardingScreen } from '@/presentation/features/onboarding/components/onboarding-screen';
import { SaveProblem } from '@/presentation/features/onboarding/components/save-problem';
import { useSave } from '@/presentation/features/onboarding/use-save';
import { MessageBubble } from '@/presentation/features/reflect/components/chat/message-bubble';
import { useTheme } from '@/presentation/hooks/use-theme';
import { radius, spacing } from '@/presentation/theme/tokens';

/**
 * The last step: how their first chat will open, in the guide's own words for what helps them
 * most. Either action finishes onboarding once the account has it, then opens the app through the
 * route guards: a new, empty session in the chat, or Home. Neither ever leads to plans.
 */
export default function ReadyScreen() {
  const { colors } = useTheme();
  const mode = useOnboardingStore((state) => state.supportMode);
  const opener = openerFor(mode);
  const save = useSave();

  return (
    <OnboardingScreen
      step="ready"
      footer={
        save.failed ? (
          <SaveProblem onRetry={save.retry} saving={save.saving} />
        ) : (
          <>
            <Button
              testID="ready-start"
              label={save.saving ? 'Saving…' : 'Start my first clarity session'}
              icon="arrow-forward"
              haptic="success"
              sound="done"
              disabled={save.saving}
              onPress={() => void save.run(() => onboarding.finish({ startSession: true }))}
            />
            <Button
              testID="ready-home"
              variant="quiet"
              label="I’ll explore first"
              disabled={save.saving}
              onPress={() => void save.run(() => onboarding.finish())}
            />
          </>
        )
      }>
      <FadeIn order={0} style={styles.header}>
        <ThemedText variant="title" accessibilityRole="header">
          Your first session starts here.
        </ThemedText>
        <ThemedText color="textMuted">
          Answer however it comes out. There’s no wrong way.
        </ThemedText>
      </FadeIn>
      <FadeIn order={2}>
        <MessageBubble message={{ id: 'ready-opener', from: 'guide', text: opener.text }} />
      </FadeIn>
      <FadeIn order={3}>
        <View style={[styles.note, { backgroundColor: colors.surfaceMuted }]}>
          <Icon name="sparkles-outline" size={18} color="primary" />
          <ThemedText testID="ready-plan" variant="caption" style={styles.flex}>
            {`${FREE_SESSIONS_PER_MONTH} free Clarity Sessions each month, and your saved cards are always yours.`}
          </ThemedText>
        </View>
      </FadeIn>
    </OnboardingScreen>
  );
}

const styles = StyleSheet.create({
  header: {
    gap: spacing.xs,
  },
  note: {
    alignItems: 'center',
    borderRadius: radius.md,
    flexDirection: 'row',
    gap: spacing.sm,
    padding: spacing.sm + spacing.xs,
  },
  flex: {
    flex: 1,
  },
});

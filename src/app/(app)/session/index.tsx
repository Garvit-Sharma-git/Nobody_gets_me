import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, type TextInputInstance, View } from 'react-native';

import { Button } from '@/components/button';
import { FadeIn } from '@/components/fade-in';
import { Icon } from '@/components/icon';
import { PressableScale } from '@/components/pressable-scale';
import { TextArea } from '@/components/text-area';
import { ThemedText } from '@/components/themed-text';
import { useOnboardingStore } from '@/features/onboarding/store';
import { SessionFrame, StepHeader } from '@/features/reflect/components/session-frame';
import { clarifySession, loadFollowUps, startersFor } from '@/features/reflect/flow';
import { detectSafetyConcern } from '@/features/reflect/safety';
import { useSessionStore } from '@/features/reflect/session-store';
import { STARTERS } from '@/features/reflect/taxonomy';
import { useTheme } from '@/hooks/use-theme';
import { radius, spacing } from '@/theme/tokens';

/**
 * Step one: "What's on your mind?" Free text, no categories, nothing to pick first. The AI then
 * asks only what's missing, often nothing at all.
 */
export default function StartScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const { prompt } = useLocalSearchParams<{ prompt?: string }>();
  const text = useSessionStore((state) => state.text);
  const setText = useSessionStore((state) => state.setText);
  const interests = useOnboardingStore((state) => state.interests);
  const input = useRef<TextInputInstance>(null);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  // A prompt tapped on Home starts the words off.
  useEffect(() => {
    const starter = STARTERS[Number(prompt)]?.starter;
    if (starter && !useSessionStore.getState().text) {
      setText(starter);
    }
  }, [prompt, setText]);

  const ready = text.trim().length >= 2;

  const next = async () => {
    // Help comes before any AI, and instead of it.
    if (detectSafetyConcern(text) === 'crisis') {
      router.push('/session/support');
      return;
    }
    setBusy(true);
    setFailed(false);
    try {
      if ((await loadFollowUps()) > 0) {
        router.push({ pathname: '/session/questions', params: { index: '0' } });
      } else {
        await clarifySession();
        router.push('/session/feelings');
      }
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  };

  return (
    <SessionFrame
      step="share"
      keyboard
      footer={
        <Button
          testID="start-continue"
          label={busy ? 'Reading…' : 'Continue'}
          icon={busy ? undefined : 'arrow-forward'}
          haptic="confirm"
          disabled={!ready || busy}
          onPress={() => void next()}
        />
      }>
      <FadeIn order={0}>
        <StepHeader
          title="What’s on your mind?"
          line="Write it the way you’d tell a friend. It doesn’t need to be tidy."
        />
      </FadeIn>
      <FadeIn order={1} style={styles.field}>
        <TextArea
          ref={input}
          testID="start-text"
          accessibilityLabel="What’s on your mind"
          value={text}
          onChangeText={setText}
          placeholder="Something happened, and I can’t stop thinking about it…"
          maxLength={2000}
          minHeight={180}
        />
        <View style={styles.private}>
          <Icon name="lock-closed-outline" size={14} color="textMuted" />
          <ThemedText variant="caption" color="textMuted">
            Private. Nothing is saved unless you choose to.
          </ThemedText>
        </View>
        {failed ? (
          <ThemedText testID="start-failed" variant="caption" color="danger">
            Couldn’t reach the AI. Check your connection and try again.
          </ThemedText>
        ) : null}
      </FadeIn>

      {text.trim().length === 0 ? (
        <FadeIn order={2} style={styles.starters}>
          <ThemedText variant="overline" color="textMuted">
            NOT SURE WHERE TO START?
          </ThemedText>
          {startersFor(interests).map((index) => (
            <PressableScale
              key={STARTERS[index].prompt}
              testID={`starter-${index}`}
              accessibilityRole="button"
              accessibilityLabel={STARTERS[index].prompt}
              accessibilityHint="Starts your words off for you"
              onPress={() => {
                setText(STARTERS[index].starter);
                input.current?.focus();
              }}
              style={[
                styles.starter,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}>
              <ThemedText variant="callout" style={styles.flex}>
                {STARTERS[index].prompt}
              </ThemedText>
              <Icon name="arrow-forward" size={16} color="textMuted" />
            </PressableScale>
          ))}
        </FadeIn>
      ) : null}
    </SessionFrame>
  );
}

const styles = StyleSheet.create({
  field: {
    gap: spacing.sm,
  },
  private: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: spacing.xs + 2,
  },
  starters: {
    gap: spacing.sm,
  },
  starter: {
    alignItems: 'center',
    borderRadius: radius.md,
    borderWidth: StyleSheet.hairlineWidth,
    flexDirection: 'row',
    gap: spacing.sm,
    minHeight: 52,
    paddingHorizontal: spacing.md,
  },
  flex: {
    flex: 1,
  },
});

import * as Clipboard from 'expo-clipboard';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { reflectionEngine } from '@/composition/backend';
import { useReflectionsStore, useSessionStore } from '@/composition/stores';
import { MESSAGE_STYLES, NEXT_STEPS } from '@/domain/clarity/taxonomy';
import type { MessageHelp, MessageStyle, NextStepKind } from '@/domain/clarity/types';
import { detectSafetyConcern } from '@/domain/safety/detect';
import { CrisisCard } from '@/presentation/features/reflect/components/crisis-card';
import { AppScreen } from '@/presentation/components/app-screen';
import { Button } from '@/presentation/components/button';
import { Chip } from '@/presentation/components/chip';
import { FadeIn } from '@/presentation/components/fade-in';
import { IconButton } from '@/presentation/components/icon-button';
import { TextArea } from '@/presentation/components/text-area';
import { ThemedText } from '@/presentation/components/themed-text';
import { DemoBadge } from '@/presentation/features/reflect/components/demo-badge';
import { FlagButton } from '@/presentation/features/reflect/components/flag-button';
import { useTheme } from '@/presentation/hooks/use-theme';
import { haptic } from '@/presentation/lib/haptics';
import { radius, spacing } from '@/presentation/theme/tokens';

const STYLE_ORDER = Object.keys(MESSAGE_STYLES) as MessageStyle[];

const STYLE_FOR_STEP: Partial<Record<NextStepKind, MessageStyle>> = {
  ask: 'ask',
  express: 'calm',
  boundary: 'boundary',
};

/**
 * Help saying the chosen step in the person's own voice. "Keep mine" is an equal choice, and
 * nothing is ever sent from here.
 */
export default function SayItScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const savedStep = useReflectionsStore(
    (state) => state.reflections.find((reflection) => reflection.id === id)?.nextStep ?? null,
  );
  const sessionStep = useSessionStore((state) => state.nextStep);
  const step = id ? savedStep : sessionStep;
  const [style, setStyle] = useState<MessageStyle>((step && STYLE_FOR_STEP[step.kind]) ?? 'calm');
  const [draft, setDraft] = useState('');
  const [result, setResult] = useState<MessageHelp | null>(null);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const [copied, setCopied] = useState<'mine' | 'suggested' | null>(null);
  // Checked here first, so crisis words bring up help and never reach the AI.
  const concern = detectSafetyConcern(draft);
  const close = <IconButton icon="close" label="Close" onPress={() => router.back()} />;

  const help = async () => {
    setBusy(true);
    setFailed(false);
    try {
      setResult(await reflectionEngine.draft({ style, draft: draft.trim(), nextStep: step }));
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  };

  const copy = async (which: 'mine' | 'suggested') => {
    if (!result) {
      return;
    }
    try {
      await Clipboard.setStringAsync(which === 'mine' ? draft.trim() : result.message);
    } catch {
      return;
    }
    haptic('success');
    setCopied(which);
  };

  if (result) {
    return (
      <AppScreen
        ambient={false}
        left={close}
        footer={<Button testID="say-it-done" label="Done" onPress={() => router.back()} />}>
        <FadeIn order={0}>
          <ThemedText variant="title" accessibilityRole="header">
            Here’s one way to say it
          </ThemedText>
        </FadeIn>
        <DemoBadge />
        <FadeIn order={1}>
          <View
            style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <ThemedText variant="overline" color="textMuted">
              YOURS
            </ThemedText>
            <ThemedText testID="your-draft" variant="callout">
              {draft.trim()}
            </ThemedText>
          </View>
        </FadeIn>
        <FadeIn order={2}>
          <View
            style={[
              styles.card,
              { backgroundColor: colors.primarySoft, borderColor: colors.primarySoft },
            ]}>
            <ThemedText variant="overline" color="primary">
              {MESSAGE_STYLES[style].label.toUpperCase()}
            </ThemedText>
            <ThemedText testID="suggested-message" variant="callout">
              {result.message}
            </ThemedText>
          </View>
        </FadeIn>
        {result.tip ? (
          <ThemedText variant="caption" color="textMuted">
            {result.tip}
          </ThemedText>
        ) : null}
        <View style={styles.choices}>
          <View style={styles.flex}>
            <Button
              testID="keep-mine"
              variant="secondary"
              label={copied === 'mine' ? 'Copied' : 'Keep mine'}
              accessibilityLabel="Keep mine and copy it"
              onPress={() => void copy('mine')}
            />
          </View>
          <View style={styles.flex}>
            <Button
              testID="use-suggested"
              variant="secondary"
              label={copied === 'suggested' ? 'Copied' : 'Use this one'}
              accessibilityLabel="Use this one and copy it"
              onPress={() => void copy('suggested')}
            />
          </View>
        </View>
        <ThemedText
          testID="nothing-sent"
          variant="caption"
          color="textMuted"
          style={styles.centered}>
          {copied
            ? 'Copied. Send it only if and when it feels right.'
            : 'Nothing is sent from here.'}
        </ThemedText>
        <Button
          testID="try-again"
          variant="quiet"
          label="Try a different way"
          onPress={() => {
            setResult(null);
            setCopied(null);
          }}
        />
        <FlagButton place="message" />
      </AppScreen>
    );
  }

  return (
    <AppScreen
      keyboard
      ambient={false}
      left={close}
      footer={
        <Button
          testID="say-it-help"
          label={busy ? 'Working on it…' : 'Help me say it'}
          haptic="confirm"
          disabled={draft.trim().length === 0 || busy || concern === 'crisis'}
          onPress={() => void help()}
        />
      }>
      <FadeIn order={0} style={styles.header}>
        <ThemedText variant="title" accessibilityRole="header">
          Help me say it
        </ThemedText>
        {step ? (
          <ThemedText color="textMuted">
            Your step: {NEXT_STEPS[step.kind].label}
            {step.note ? ` · ${step.note}` : ''}
          </ThemedText>
        ) : null}
      </FadeIn>
      <FadeIn order={1}>
        <TextArea
          testID="say-it-draft"
          accessibilityLabel="What you want to say"
          value={draft}
          onChangeText={setDraft}
          placeholder="Write it however it comes out. It doesn’t need to be good yet."
          maxLength={1000}
          minHeight={140}
        />
      </FadeIn>
      {concern ? <CrisisCard concern={concern} /> : null}
      <FadeIn order={2} style={styles.block}>
        <ThemedText variant="label">How should it sound?</ThemedText>
        <View
          accessibilityRole="radiogroup"
          accessibilityLabel="How it should sound"
          style={styles.chips}>
          {STYLE_ORDER.map((option) => (
            <Chip
              key={option}
              testID={`style-${option}`}
              label={MESSAGE_STYLES[option].label}
              selected={style === option}
              onSelect={() => setStyle(option)}
            />
          ))}
        </View>
      </FadeIn>
      {failed ? (
        <ThemedText variant="caption" color="danger">
          Couldn’t reach the AI. Check your connection and try again.
        </ThemedText>
      ) : null}
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  header: {
    gap: spacing.xs,
  },
  block: {
    gap: spacing.sm,
  },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  card: {
    borderRadius: radius.lg,
    borderWidth: 1.5,
    gap: spacing.sm,
    padding: spacing.md,
  },
  choices: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  centered: {
    textAlign: 'center',
  },
  flex: {
    flex: 1,
  },
});

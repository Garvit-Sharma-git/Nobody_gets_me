import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { FadeIn } from '@/components/fade-in';
import { Icon } from '@/components/icon';
import { TextArea } from '@/components/text-area';
import { ThemedText } from '@/components/themed-text';
import { SessionFrame, SessionGone } from '@/features/reflect/components/session-frame';
import { clarifySession } from '@/features/reflect/flow';
import { detectSafetyConcern } from '@/features/reflect/safety';
import { useSessionStore } from '@/features/reflect/session-store';
import { spacing } from '@/theme/tokens';

/**
 * A follow-up question, one per screen, only when something essential is missing. Each says
 * why it's asked, and can be skipped: the session works with partial context.
 */
export default function QuestionScreen() {
  const router = useRouter();
  const { index } = useLocalSearchParams<{ index?: string }>();
  const position = Number(index ?? 0);
  const followUps = useSessionStore((state) => state.followUps);
  const question = followUps?.[position];
  const value = useSessionStore((state) => (question ? (state.answers[question.id] ?? '') : ''));
  const answer = useSessionStore((state) => state.answer);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  if (!followUps || !question) {
    return <SessionGone />;
  }

  const last = position + 1 >= followUps.length;

  const next = async (skip: boolean) => {
    if (skip) {
      answer(question.id, '');
    } else if (detectSafetyConcern(value) === 'crisis') {
      router.push('/session/support');
      return;
    }
    if (!last) {
      router.push({ pathname: '/session/questions', params: { index: String(position + 1) } });
      return;
    }
    setBusy(true);
    setFailed(false);
    try {
      await clarifySession();
      router.push('/session/feelings');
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
        <>
          <Button
            testID="question-continue"
            label={busy ? 'Thinking…' : 'Continue'}
            icon={busy ? undefined : 'arrow-forward'}
            disabled={value.trim().length === 0 || busy}
            onPress={() => void next(false)}
          />
          <Button
            testID="question-skip"
            variant="quiet"
            label="Skip this question"
            disabled={busy}
            onPress={() => void next(true)}
          />
        </>
      }>
      <FadeIn order={0} style={styles.header}>
        <ThemedText variant="overline" color="textMuted">
          {followUps.length > 1
            ? `ONE MORE THING · ${position + 1} OF ${followUps.length}`
            : 'ONE MORE THING'}
        </ThemedText>
        <ThemedText variant="title" accessibilityRole="header">
          {question.text}
        </ThemedText>
        <View style={styles.why}>
          <Icon name="information-circle-outline" size={16} color="textMuted" />
          <ThemedText variant="caption" color="textMuted" style={styles.flex}>
            {question.why}
          </ThemedText>
        </View>
      </FadeIn>
      <FadeIn order={1} style={styles.field}>
        <TextArea
          testID="question-answer"
          accessibilityLabel={question.text}
          value={value}
          onChangeText={(text) => answer(question.id, text)}
          placeholder="A line or two is plenty"
          maxLength={1000}
          minHeight={120}
        />
        {failed ? (
          <ThemedText variant="caption" color="danger">
            Couldn’t reach the AI. Check your connection and try again.
          </ThemedText>
        ) : null}
      </FadeIn>
    </SessionFrame>
  );
}

const styles = StyleSheet.create({
  header: {
    gap: spacing.sm,
  },
  why: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: spacing.xs + 2,
  },
  field: {
    gap: spacing.sm,
  },
  flex: {
    flex: 1,
  },
});

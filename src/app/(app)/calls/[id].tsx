import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { useCallsStore, usePlansStore, useReflectionsStore } from '@/composition/stores';
import { openCallInChat } from '@/composition/use-cases';
import { callSeconds, callSummary, formatDuration } from '@/domain/calls/summary';
import { VOICE_STYLES } from '@/domain/calls/voices';
import { freeSessionsLeft } from '@/domain/plans/plans';
import { AppScreen } from '@/presentation/components/app-screen';
import { BackButton } from '@/presentation/components/back-button';
import { Button } from '@/presentation/components/button';
import { ConfirmButton } from '@/presentation/components/confirm-button';
import { FadeIn } from '@/presentation/components/fade-in';
import { ThemedText } from '@/presentation/components/themed-text';
import { TranscriptView } from '@/presentation/features/calls/components/transcript-view';
import { CrisisCard } from '@/presentation/features/reflect/components/crisis-card';
import { spacing } from '@/presentation/theme/tokens';

const when = (iso: string) =>
  new Date(iso).toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });

/** One past call: its transcript, the card it became, or a way to make one. Delete takes two taps. */
export default function CallScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const call = useCallsStore((state) => state.calls.find((item) => item.id === id));
  const remove = useCallsStore((state) => state.remove);
  const hasCard = useReflectionsStore((state) =>
    state.reflections.some((reflection) => reflection.id === call?.reflectionId),
  );
  const left = usePlansStore((state) => freeSessionsLeft(state));
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  if (!call) {
    return (
      <AppScreen left={<BackButton />} centered>
        <ThemedText variant="title" style={styles.centered}>
          This call is gone
        </ThemedText>
      </AppScreen>
    );
  }

  const makeCard = async () => {
    if (left <= 0) {
      router.push({ pathname: '/plans', params: { reason: 'limit' } });
      return;
    }
    setBusy(true);
    setFailed(false);
    try {
      if (await openCallInChat(call)) {
        router.dismissTo('/chat');
      }
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  };

  const details = [
    formatDuration(callSeconds(call)),
    `${VOICE_STYLES[call.voice].label} voice`,
    call.input === 'voice' ? 'Spoken' : 'Typed',
  ].join(' · ');

  return (
    <AppScreen left={<BackButton />}>
      <FadeIn order={0} style={styles.header}>
        <ThemedText variant="overline" color="textMuted">
          CALL · {when(call.startedAt).toUpperCase()}
        </ThemedText>
        <ThemedText variant="title" accessibilityRole="header" numberOfLines={3}>
          {callSummary(call) ?? 'A call'}
        </ThemedText>
        <ThemedText color="textMuted">{details}</ThemedText>
      </FadeIn>

      {call.concern === 'crisis' ? <CrisisCard concern="crisis" /> : null}

      {hasCard && call.reflectionId ? (
        <Button
          testID="open-call-card"
          variant="secondary"
          icon="albums-outline"
          label="Open the card it became"
          onPress={() =>
            router.push({ pathname: '/card/[id]', params: { id: call.reflectionId ?? '' } })
          }
        />
      ) : (call.session || call.pending || call.snapshot?.text) && !call.concern ? (
        <Button
          testID="call-make-card"
          variant="secondary"
          icon="albums-outline"
          label={busy ? 'Opening…' : 'Turn this into a card'}
          disabled={busy}
          onPress={() => void makeCard()}
        />
      ) : null}
      {failed ? (
        <ThemedText variant="caption" color="danger">
          Couldn’t reach the AI. Check your connection and try again.
        </ThemedText>
      ) : null}

      <FadeIn order={1} style={styles.section}>
        <ThemedText variant="heading" accessibilityRole="header">
          Transcript
        </ThemedText>
        <TranscriptView lines={call.lines} />
      </FadeIn>

      <View style={styles.delete}>
        <ConfirmButton
          testID="delete-call"
          label="Delete this call"
          confirmLabel="Tap again to delete it and its transcript"
          onConfirm={() => {
            remove(call.id);
            router.back();
          }}
        />
      </View>
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  centered: {
    textAlign: 'center',
  },
  header: {
    gap: spacing.xs,
  },
  section: {
    gap: spacing.sm,
  },
  delete: {
    paddingTop: spacing.sm,
  },
});

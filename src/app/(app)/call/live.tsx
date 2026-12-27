import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';

import type { CallPhase } from '@/application/calls/call-controller';
import { useCallsStore } from '@/composition/stores';
import { openCallInChat } from '@/composition/use-cases';
import { callSeconds, formatDuration } from '@/domain/calls/summary';
import { parseOpening } from '@/domain/calls/types';
import { DEFAULT_VOICE, parseVoice, voiceLabel } from '@/domain/calls/voices';
import { AppScreen } from '@/presentation/components/app-screen';
import { Button } from '@/presentation/components/button';
import { FadeIn } from '@/presentation/components/fade-in';
import { IconButton } from '@/presentation/components/icon-button';
import { TextArea } from '@/presentation/components/text-area';
import { ThemedText } from '@/presentation/components/themed-text';
import { CallControls } from '@/presentation/features/calls/components/call-controls';
import { type OrbMode, VoiceOrb } from '@/presentation/features/calls/components/voice-orb';
import { useCall } from '@/presentation/features/calls/use-call';
import { CrisisCard } from '@/presentation/features/reflect/components/crisis-card';
import { useNow } from '@/presentation/hooks/use-now';
import { useTheme } from '@/presentation/hooks/use-theme';
import { radius, spacing } from '@/presentation/theme/tokens';

const STATUS: Record<CallPhase, string> = {
  starting: 'CONNECTING',
  speaking: 'SPEAKING',
  listening: 'LISTENING',
  thinking: 'THINKING',
  trouble: 'PAUSED',
  support: 'HELP IS HERE',
  ended: 'CALL ENDED',
};

const ORB: Record<CallPhase, OrbMode> = {
  starting: 'thinking',
  speaking: 'speaking',
  listening: 'listening',
  thinking: 'thinking',
  trouble: 'still',
  support: 'still',
  ended: 'still',
};

/**
 * A call: the guide talks the situation through in the chosen voice, one turn at a time, and a
 * pause ends each turn. Three controls, as on any call: speaker, mute and end. Everything said
 * is kept in the call's transcript, and afterwards the conversation opens in the chat, usually
 * at the Clarity Card.
 */
export default function LiveCallScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const params = useLocalSearchParams<{ gender?: string; style?: string; opening?: string }>();
  const voice = parseVoice(params.gender, params.style) ?? DEFAULT_VOICE;
  const call = useCall(voice, parseOpening(params.opening));
  const saved = useCallsStore((state) => state.calls.find((item) => item.id === call.callId));
  const over = Boolean(saved?.endedAt);
  const now = useNow(!over);
  const [typed, setTyped] = useState('');
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  const seconds = saved ? callSeconds(saved, now) : 0;
  const crisis = saved?.concern === 'crisis';
  const talked = Boolean(
    saved?.pending || saved?.snapshot?.messages.some((message) => message.from === 'you'),
  );
  const canContinue = over && !crisis && talked;
  const cardReady = saved?.snapshot?.stage === 'card';
  const yourTurn = !over && call.phase === 'listening';
  const typing = yourTurn && !call.voiceInput;
  const status =
    yourTurn && call.muted
      ? 'MUTED'
      : over
        ? `CALL ENDED · ${formatDuration(seconds)}`
        : STATUS[call.phase];
  const orb: OrbMode = over || typing || call.muted ? 'still' : ORB[call.phase];

  const continueToCard = async () => {
    if (!saved) {
      return;
    }
    setBusy(true);
    setFailed(false);
    try {
      if (await openCallInChat(saved)) {
        router.dismissTo('/chat');
      }
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  };

  const send = () => {
    const words = typed.trim();
    if (words) {
      setTyped('');
      call.submit(words);
    }
  };

  const trouble = !over && call.phase === 'trouble';
  const footer = !over ? (
    <>
      {trouble ? (
        <Button
          testID="call-retry"
          variant="secondary"
          label="Try again"
          icon="refresh"
          onPress={call.retry}
        />
      ) : null}
      <CallControls
        speaker={call.speaker}
        muted={call.muted}
        canMute={call.voiceInput}
        onSpeaker={call.toggleSpeaker}
        onMute={call.toggleMute}
        onEnd={call.end}
      />
    </>
  ) : canContinue ? (
    <>
      <Button
        testID="call-continue"
        label={busy ? 'Opening…' : cardReady ? 'See your Clarity Card' : 'Continue in chat'}
        icon={busy ? undefined : 'arrow-forward'}
        haptic="confirm"
        disabled={busy}
        onPress={() => void continueToCard()}
      />
      <Button
        testID="call-home"
        variant="quiet"
        label="Done for now"
        onPress={() => router.dismissTo('/')}
      />
    </>
  ) : (
    <Button testID="call-home" label="Back to Home" onPress={() => router.dismissTo('/')} />
  );

  return (
    <AppScreen
      keyboard
      left={
        over ? (
          <IconButton icon="close" label="Close" onPress={() => router.dismissTo('/')} />
        ) : null
      }
      center={
        <View style={styles.clock}>
          <ThemedText testID="call-clock" variant="label">
            {!over && call.limitSeconds
              ? `${formatDuration(Math.min(seconds, call.limitSeconds))} / ${formatDuration(call.limitSeconds)}`
              : formatDuration(seconds)}
          </ThemedText>
          <ThemedText variant="caption" color="textMuted">
            {voiceLabel(voice.style, voice.gender)}
          </ThemedText>
        </View>
      }
      footer={footer}>
      <View style={styles.stage}>
        <VoiceOrb mode={orb} />
        <ThemedText testID="call-status" variant="overline" color="primary" style={styles.centered}>
          {status}
        </ThemedText>
        {over ? (
          <FadeIn style={styles.copy}>
            <ThemedText variant="title" accessibilityRole="header" style={styles.centered}>
              {crisis
                ? 'You deserve support right now'
                : cardReady
                  ? 'Your Clarity Card is ready'
                  : 'Thanks for talking it through'}
            </ThemedText>
            <ThemedText color="textMuted" style={styles.centered}>
              {cardReady
                ? 'Look it over and save it. The call is in History, with its transcript.'
                : canContinue
                  ? 'Saved to History, with its transcript. Pick up where you left off in the chat.'
                  : 'Saved to History, with its transcript.'}
            </ThemedText>
          </FadeIn>
        ) : (
          <ThemedText
            testID="guide-line"
            variant={call.guideLine.length > 160 ? 'callout' : 'heading'}
            accessibilityLiveRegion="polite"
            style={styles.centered}>
            {call.guideLine}
          </ThemedText>
        )}
      </View>

      {trouble ? (
        <View
          testID="call-trouble"
          accessibilityRole="alert"
          style={[styles.heard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <ThemedText variant="label">
            {call.trouble === 'voice' ? 'Couldn’t reach the voice' : 'Something went wrong'}
          </ThemedText>
          <ThemedText variant="callout" color="textMuted">
            {call.trouble === 'voice'
              ? 'Check your connection, then try again. Nothing you said is lost.'
              : 'Try again, and say it once more. Nothing you said is lost.'}
          </ThemedText>
        </View>
      ) : null}

      {crisis ? <CrisisCard concern="crisis" /> : null}

      {yourTurn && call.voiceInput ? (
        <View
          testID="call-heard"
          style={[styles.heard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <ThemedText variant="overline" color="textMuted">
            YOU
          </ThemedText>
          <ThemedText variant="callout" color={call.heard ? 'text' : 'textMuted'}>
            {call.muted
              ? 'You’re muted. Tap Unmute when you want to talk.'
              : call.heard || 'Listening… take your time. A pause lets the guide reply.'}
          </ThemedText>
        </View>
      ) : null}

      {typing ? (
        <View style={styles.field}>
          <TextArea
            testID="call-typed"
            accessibilityLabel="Your reply"
            value={typed}
            onChangeText={setTyped}
            placeholder="Type what you’d say…"
            maxLength={2000}
            minHeight={96}
          />
          <Button
            testID="call-send"
            variant="secondary"
            label="Done"
            icon="arrow-up"
            disabled={typed.trim().length === 0}
            onPress={send}
          />
          <ThemedText variant="caption" color="textMuted">
            This version can’t listen, so type your reply. The guide still speaks.
            {Platform.OS === 'ios' ? ' If you can’t hear it, turn off silent mode.' : ''}
          </ThemedText>
        </View>
      ) : null}

      {failed ? (
        <ThemedText variant="caption" color="danger">
          Couldn’t reach the AI. Check your connection and try again.
        </ThemedText>
      ) : null}
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  stage: {
    alignItems: 'center',
    gap: spacing.sm,
    paddingTop: spacing.sm,
  },
  copy: {
    gap: spacing.xs,
  },
  centered: {
    textAlign: 'center',
  },
  clock: {
    alignItems: 'center',
  },
  heard: {
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    gap: spacing.xs,
    padding: spacing.md,
  },
  field: {
    gap: spacing.sm,
  },
});
